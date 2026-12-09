"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getDb, nextReference } from "@/lib/db";
import { requireUser, getCurrentUser } from "@/lib/auth";
import { addToCart, clearCart, getCart, removeCartItem, setCartQuantity } from "@/lib/cart";
import { checkoutSchema, fieldErrors, formObject, reviewSchema } from "@/lib/validation";
import { notifyAdmins, notifyUser } from "@/lib/notify";
import { initializeTransaction, paystackConfigured } from "@/lib/paystack";
import { formatMoney } from "@/lib/money";
import { isEnabled } from "@/lib/settings";
import { rateLimit } from "@/lib/rate-limit";
import type { ActionState } from "@/lib/action-state";

export async function addToCartAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const productId = Number(formData.get("productId"));
  const quantity = Number(formData.get("quantity") ?? 1);
  if (!Number.isInteger(productId) || productId <= 0) return { error: "Choose a valid product." };
  const error = await addToCart(productId, Number.isFinite(quantity) ? quantity : 1);
  if (error) return { error };
  revalidatePath("/cart");
  revalidatePath("/shop");
  return { success: "Added to your cart." };
}

export async function updateCartAction(formData: FormData) {
  const itemId = Number(formData.get("itemId"));
  const quantity = Number(formData.get("quantity"));
  if (Number.isInteger(itemId)) await setCartQuantity(itemId, Number.isFinite(quantity) ? quantity : 0);
  revalidatePath("/cart");
  redirect("/cart");
}

export async function removeCartAction(formData: FormData) {
  const itemId = Number(formData.get("itemId"));
  if (Number.isInteger(itemId)) await removeCartItem(itemId);
  revalidatePath("/cart");
  redirect("/cart");
}

export async function toggleWishlistAction(formData: FormData) {
  const user = await requireUser("/shop");
  const productId = Number(formData.get("productId"));
  const back = String(formData.get("back") || "/account/wishlist");
  const db = getDb();
  if (Number.isInteger(productId) && productId > 0) {
    const exists = db
      .prepare("SELECT id FROM wishlists WHERE user_id = ? AND product_id = ?")
      .get(user.id, productId) as { id: number } | undefined;
    if (exists) db.prepare("DELETE FROM wishlists WHERE id = ?").run(exists.id);
    else db.prepare("INSERT INTO wishlists (user_id, product_id) VALUES (?, ?)").run(user.id, productId);
  }
  revalidatePath(back);
  redirect(back.startsWith("/") ? back : "/account/wishlist");
}

export async function placeOrderAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser("/checkout");
  if (!rateLimit(`checkout:${user.id}`, 10, 10 * 60 * 1000)) {
    return { error: "Too many checkout attempts. Please wait a few minutes." };
  }
  const parsed = checkoutSchema.safeParse(formObject(formData));
  if (!parsed.success) return { error: fieldErrors(parsed.error) };
  const data = parsed.data;

  if (!isEnabled("online_payments_enabled") || !paystackConfigured()) {
    return {
      error:
        "Online payment is not available yet, so orders cannot be placed. Please contact us to order, or try again later.",
    };
  }

  const cart = await getCart();
  if (!cart.id || cart.lines.length === 0) return { error: "Your cart is empty." };

  const db = getDb();
  let deliveryFee = 0;
  let deliveryAddress: string | null = null;
  let deliveryLocationId: number | null = null;
  let collectionLocationId: number | null = null;

  if (data.fulfilment === "delivery") {
    if (data.addressId) {
      const address = db
        .prepare("SELECT * FROM user_addresses WHERE id = ? AND user_id = ? AND deleted_at IS NULL")
        .get(data.addressId, user.id) as { address: string; city: string | null; region: string | null } | undefined;
      if (!address) return { error: "The saved address was not found. Choose another address." };
      deliveryAddress = [address.address, address.city, address.region].filter(Boolean).join(", ");
    } else {
      if (!data.deliveryAddress || data.deliveryAddress.length < 10) {
        return { error: "Enter the full delivery address." };
      }
      deliveryAddress = data.deliveryAddress;
    }
    if (!data.deliveryLocationId) return { error: "Choose your delivery area so we can add the correct fee." };
    const location = db
      .prepare("SELECT * FROM delivery_locations WHERE id = ? AND active = 1")
      .get(data.deliveryLocationId) as { fee_pesewas: number } | undefined;
    if (!location) return { error: "That delivery area is not available. Choose another one." };
    deliveryFee = location.fee_pesewas;
    deliveryLocationId = data.deliveryLocationId;
  } else {
    if (!data.collectionLocationId) return { error: "Choose a collection location." };
    const location = db
      .prepare("SELECT id FROM collection_locations WHERE id = ? AND active = 1")
      .get(data.collectionLocationId) as { id: number } | undefined;
    if (!location) return { error: "That collection location is not available." };
    collectionLocationId = location.id;
  }

  // Recalculate every line from the database. Browser prices are ignored.
  for (const line of cart.lines) {
    if (line.quantity > line.stock) {
      return { error: `${line.name} has only ${line.stock} left in stock. Please update your cart.` };
    }
    if (data.fulfilment === "delivery" && line.deliveryAvailable !== 1) {
      return { error: `${line.name} can only be collected from the shop. Choose collection.` };
    }
  }

  const subtotal = cart.lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const total = subtotal + deliveryFee;
  const reference = nextReference("ORD");

  let orderId = 0;
  const tx = db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO orders (reference, user_id, customer_name, email, phone, fulfilment, status, payment_status,
           subtotal_pesewas, discount_pesewas, delivery_fee_pesewas, total_pesewas, delivery_address,
           delivery_instructions, delivery_location_id, collection_location_id)
         VALUES (?, ?, ?, ?, ?, ?, 'pending_payment', 'unpaid', ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        reference,
        user.id,
        data.name,
        data.email,
        data.phone,
        data.fulfilment,
        subtotal,
        cart.discount,
        deliveryFee,
        total,
        deliveryAddress,
        data.instructions || null,
        deliveryLocationId,
        collectionLocationId
      );
    orderId = Number(info.lastInsertRowid);
    const insertItem = db.prepare(
      `INSERT INTO order_items (order_id, product_id, name, sku, unit_price_pesewas, quantity, line_total_pesewas)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const line of cart.lines) {
      insertItem.run(orderId, line.productId, line.name, line.sku, line.price, line.quantity, line.lineTotal);
    }
  });
  tx();

  const paymentReference = nextReference("PAY");
  db.prepare(
    `INSERT INTO payments (reference, user_id, purpose, order_id, amount_pesewas, currency, status)
     VALUES (?, ?, 'order', ?, ?, 'GHS', 'pending')`
  ).run(paymentReference, user.id, orderId, total);

  await notifyUser(user.id, {
    title: "Order placed",
    body: `Order ${reference} for ${formatMoney(total)} is waiting for payment.`,
    link: `/account/orders/${reference}`,
    type: "order",
  });
  await notifyAdmins({
    title: "New order",
    body: `${user.name} placed order ${reference} for ${formatMoney(total)}.`,
    link: "/admin/orders",
    type: "order",
  });

  try {
    const init = await initializeTransaction({
      email: data.email,
      amountPesewas: total,
      reference: paymentReference,
      metadata: { orderReference: reference, purpose: "order" },
    });
    db.prepare("UPDATE payments SET authorization_url = ?, access_code = ? WHERE reference = ?").run(
      init.authorization_url,
      init.access_code,
      paymentReference
    );
    await clearCart(cart.id);
    revalidatePath("/cart");
    redirect(init.authorization_url);
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    db.prepare("UPDATE payments SET status = 'failed', gateway_response = ? WHERE reference = ?").run(
      error instanceof Error ? error.message : "Payment could not start",
      paymentReference
    );
    redirect(`/account/orders/${reference}?payment=failed`);
  }
}

export async function payOrderAction(formData: FormData) {
  const user = await requireUser("/account/orders");
  const reference = String(formData.get("reference") ?? "");
  const db = getDb();
  const order = db
    .prepare("SELECT * FROM orders WHERE reference = ? AND user_id = ?")
    .get(reference, user.id) as
    | { id: number; reference: string; total_pesewas: number; payment_status: string; status: string }
    | undefined;
  if (!order) redirect("/account/orders");
  if (order.payment_status === "paid" || order.status === "cancelled") redirect(`/account/orders/${reference}`);
  if (!paystackConfigured()) redirect(`/account/orders/${reference}?payment=unavailable`);

  const paymentReference = nextReference("PAY");
  db.prepare(
    `INSERT INTO payments (reference, user_id, purpose, order_id, amount_pesewas, currency, status)
     VALUES (?, ?, 'order', ?, ?, 'GHS', 'pending')`
  ).run(paymentReference, user.id, order.id, order.total_pesewas);
  try {
    const init = await initializeTransaction({
      email: user.email,
      amountPesewas: order.total_pesewas,
      reference: paymentReference,
      metadata: { orderReference: reference, purpose: "order" },
    });
    db.prepare("UPDATE payments SET authorization_url = ?, access_code = ? WHERE reference = ?").run(
      init.authorization_url,
      init.access_code,
      paymentReference
    );
    redirect(init.authorization_url);
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    db.prepare("UPDATE payments SET status = 'failed', gateway_response = ? WHERE reference = ?").run(
      error instanceof Error ? error.message : "Payment could not start",
      paymentReference
    );
    redirect(`/account/orders/${reference}?payment=failed`);
  }
}

export async function submitReviewAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please log in to write a review." };
  const parsed = reviewSchema.safeParse(formObject(formData));
  if (!parsed.success) return { error: fieldErrors(parsed.error) };
  const kind = String(formData.get("kind") ?? "");
  const db = getDb();

  if (kind === "service") {
    const bookingId = Number(formData.get("bookingId"));
    const booking = db
      .prepare("SELECT id, service_id, status FROM service_bookings WHERE id = ? AND user_id = ?")
      .get(bookingId, user.id) as { id: number; service_id: number; status: string } | undefined;
    if (!booking) return { error: "That booking was not found on your account." };
    if (booking.status !== "completed") return { error: "You can review a service after it is completed." };
    const exists = db.prepare("SELECT id FROM reviews WHERE booking_id = ?").get(booking.id);
    if (exists) return { error: "You already reviewed this booking." };
    db.prepare(
      `INSERT INTO reviews (user_id, kind, service_id, booking_id, rating, title, body, status)
       VALUES (?, 'service', ?, ?, ?, ?, ?, 'pending')`
    ).run(user.id, booking.service_id, booking.id, parsed.data.rating, parsed.data.title || null, parsed.data.body);
  } else if (kind === "product") {
    const productId = Number(formData.get("productId"));
    const purchased = db
      .prepare(
        `SELECT oi.id FROM order_items oi JOIN orders o ON o.id = oi.order_id
         WHERE oi.product_id = ? AND o.user_id = ? AND o.status = 'completed' LIMIT 1`
      )
      .get(productId, user.id);
    if (!purchased) return { error: "You can review a product after a completed order that includes it." };
    const exists = db
      .prepare("SELECT id FROM reviews WHERE user_id = ? AND product_id = ?")
      .get(user.id, productId);
    if (exists) return { error: "You already reviewed this product." };
    db.prepare(
      `INSERT INTO reviews (user_id, kind, product_id, rating, title, body, status)
       VALUES (?, 'product', ?, ?, ?, ?, 'pending')`
    ).run(user.id, productId, parsed.data.rating, parsed.data.title || null, parsed.data.body);
  } else {
    return { error: "Choose what you are reviewing." };
  }

  await notifyAdmins({
    title: "New review to approve",
    body: `${user.name} left a ${parsed.data.rating}-star review.`,
    link: "/admin/reviews",
    type: "review",
  });
  revalidatePath("/account/reviews");
  return { success: "Thank you. Your review is waiting for approval." };
}

export async function deleteReviewAction(formData: FormData) {
  const user = await requireUser("/account/reviews");
  const id = Number(formData.get("id"));
  getDb().prepare("DELETE FROM reviews WHERE id = ? AND user_id = ?").run(id, user.id);
  revalidatePath("/account/reviews");
  redirect("/account/reviews");
}

export async function saveAddressAction(formData: FormData) {
  const user = await requireUser("/account/addresses");
  const label = String(formData.get("label") ?? "").trim();
  const recipient = String(formData.get("recipient") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const region = String(formData.get("region") ?? "").trim();
  const makeDefault = formData.get("isDefault") === "on";
  if (!label || !recipient || phone.length < 9 || address.length < 10) redirect("/account/addresses?error=1");
  const db = getDb();
  if (makeDefault) db.prepare("UPDATE user_addresses SET is_default = 0 WHERE user_id = ?").run(user.id);
  db.prepare(
    "INSERT INTO user_addresses (user_id, label, recipient, phone, address, city, region, is_default) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(user.id, label, recipient, phone, address, city || null, region || null, makeDefault ? 1 : 0);
  revalidatePath("/account/addresses");
  redirect("/account/addresses");
}

export async function deleteAddressAction(formData: FormData) {
  const user = await requireUser("/account/addresses");
  const id = Number(formData.get("id"));
  getDb()
    .prepare("UPDATE user_addresses SET deleted_at = datetime('now') WHERE id = ? AND user_id = ?")
    .run(id, user.id);
  revalidatePath("/account/addresses");
  redirect("/account/addresses");
}

export async function trackActivity() {
  const user = await getCurrentUser();
  if (!user) return;
  const h = await headers();
  getDb()
    .prepare("INSERT INTO audit_logs (user_id, action, entity, detail) VALUES (?, 'page.view', 'account', ?)")
    .run(user.id, h.get("user-agent")?.slice(0, 120) ?? null);
}
