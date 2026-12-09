"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getDb, nextReference, slugify } from "@/lib/db";
import { audit, hashPassword, requireAdmin } from "@/lib/auth";
import { notifyAdmins, notifyUser } from "@/lib/notify";
import { formatMoney, toPesewas } from "@/lib/money";
import { saveSettings } from "@/lib/settings";
import { messageSchema, reviewSchema } from "@/lib/validation";
import type { ActionState } from "@/lib/action-state";

const BOOKING_STATUSES = ["pending", "confirmed", "assigned", "in_progress", "completed", "cancelled", "rejected"];
const ORDER_STATUSES = [
  "pending_payment",
  "paid",
  "processing",
  "ready_for_collection",
  "dispatched",
  "out_for_delivery",
  "completed",
  "cancelled",
  "refunded",
];

function str(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

/* ------------------------------------------------------------------ bookings */

export async function updateBookingStatusAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const status = str(formData, "status");
  const note = str(formData, "note");
  if (!Number.isInteger(id) || !BOOKING_STATUSES.includes(status)) redirect("/admin/bookings");

  const db = getDb();
  const booking = db
    .prepare("SELECT b.*, s.name AS service FROM service_bookings b JOIN services s ON s.id = b.service_id WHERE b.id = ?")
    .get(id) as { id: number; reference: string; user_id: number; status: string; payment_status: string; service: string } | undefined;
  if (!booking) redirect("/admin/bookings");

  db.prepare(
    `UPDATE service_bookings SET status = ?, admin_notes = COALESCE(admin_notes,'') || ?, updated_at = datetime('now') WHERE id = ?`
  ).run(status, note ? `\n[${new Date().toISOString().slice(0, 10)}] ${note}` : "", id);
  audit(admin.id, "booking.status", "booking", id, `${booking.status} → ${status}`);

  const messages: Record<string, string> = {
    confirmed: "Your booking is confirmed.",
    assigned: "A technician has been assigned to your booking.",
    in_progress: "Work on your booking has started.",
    completed: "Your service is complete. Please check your booking for the amount due.",
    cancelled: "Your booking was cancelled by our team.",
    rejected: "We could not accept this booking. Please contact us for options.",
    pending: "Your booking is back in review.",
  };
  if (messages[status] && status !== booking.status) {
    await notifyUser(booking.user_id, {
      title: `Booking ${booking.reference}: ${status.replace(/_/g, " ")}`,
      body: messages[status],
      link: `/account/bookings/${booking.reference}`,
      type: "booking",
    });
  }
  revalidatePath("/admin/bookings");
  revalidatePath(`/admin/bookings/${id}`);
  redirect(`/admin/bookings/${id}`);
}

export async function setBookingAmountAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const amountRaw = str(formData, "amount");
  const amount = toPesewas(amountRaw);
  if (!Number.isInteger(id)) return { error: "Booking not found." };
  if (amount <= 0) return { error: "Enter the final amount in Ghana Cedis." };

  const db = getDb();
  const booking = db
    .prepare("SELECT id, reference, user_id, payment_status, status FROM service_bookings WHERE id = ?")
    .get(id) as { id: number; reference: string; user_id: number; payment_status: string; status: string } | undefined;
  if (!booking) return { error: "Booking not found." };

  db.prepare("UPDATE service_bookings SET final_amount_pesewas = ?, updated_at = datetime('now') WHERE id = ?").run(amount, id);
  audit(admin.id, "booking.set_amount", "booking", id, formatMoney(amount));
  await notifyUser(booking.user_id, {
    title: `Payment request for ${booking.reference}`,
    body: `The final amount for your service is ${formatMoney(amount)}. You can pay online from your booking page.`,
    link: `/account/bookings/${booking.reference}`,
    type: "payment",
  });
  revalidatePath(`/admin/bookings/${id}`);
  return { success: `Amount set to ${formatMoney(amount)} and the customer was notified.` };
}

export async function rescheduleBookingAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const date = str(formData, "date");
  const time = str(formData, "time");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    return { error: "Choose a valid date and time." };
  }
  const db = getDb();
  const booking = db
    .prepare("SELECT id, reference, user_id FROM service_bookings WHERE id = ?")
    .get(id) as { id: number; reference: string; user_id: number } | undefined;
  if (!booking) return { error: "Booking not found." };
  const clash = db
    .prepare(
      `SELECT id FROM service_bookings WHERE preferred_date = ? AND preferred_time = ? AND id != ?
       AND status IN ('pending','confirmed','assigned','in_progress')`
    )
    .get(date, time, id);
  if (clash) return { error: "Another booking already uses that slot." };

  db.prepare("UPDATE service_bookings SET preferred_date = ?, preferred_time = ?, updated_at = datetime('now') WHERE id = ?").run(
    date,
    time,
    id
  );
  audit(admin.id, "booking.reschedule", "booking", id, `${date} ${time}`);
  await notifyUser(booking.user_id, {
    title: `Booking ${booking.reference} rescheduled`,
    body: `Your appointment is now ${date} at ${time}.`,
    link: `/account/bookings/${booking.reference}`,
    type: "booking",
  });
  revalidatePath(`/admin/bookings/${id}`);
  return { success: "Booking rescheduled and the customer was notified." };
}

export async function addBookingNoteAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const note = str(formData, "note");
  if (!note) return { error: "Write a note first." };
  getDb()
    .prepare("UPDATE service_bookings SET admin_notes = COALESCE(admin_notes,'') || ?, updated_at = datetime('now') WHERE id = ?")
    .run(`\n[${new Date().toISOString().slice(0, 16).replace("T", " ")}] ${note}`, id);
  audit(admin.id, "booking.note", "booking", id);
  revalidatePath(`/admin/bookings/${id}`);
  return { success: "Note saved." };
}

export async function assignTechnicianAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const technician = str(formData, "technician");
  if (!technician) return { error: "Enter the technician name." };
  const db = getDb();
  const booking = db
    .prepare("SELECT reference, user_id, status FROM service_bookings WHERE id = ?")
    .get(id) as { reference: string; user_id: number; status: string } | undefined;
  if (!booking) return { error: "Booking not found." };
  db.prepare(
    "UPDATE service_bookings SET assigned_to = ?, status = CASE WHEN status = 'pending' THEN 'confirmed' ELSE status END, updated_at = datetime('now') WHERE id = ?"
  ).run(technician, id);
  audit(admin.id, "booking.assign", "booking", id, technician);
  await notifyUser(booking.user_id, {
    title: `Technician assigned to ${booking.reference}`,
    body: `${technician} will handle your service.`,
    link: `/account/bookings/${booking.reference}`,
    type: "booking",
  });
  revalidatePath(`/admin/bookings/${id}`);
  return { success: `Assigned to ${technician}.` };
}

export async function recordOfflinePaymentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const purpose = str(formData, "purpose") === "order" ? "order" : "booking";
  const targetId = Number(formData.get("targetId"));
  const method = str(formData, "method") || "Cash";
  const amount = toPesewas(str(formData, "amount"));
  if (!Number.isInteger(targetId)) return { error: "Record not found." };
  if (amount <= 0) return { error: "Enter the amount received." };

  const db = getDb();
  if (purpose === "booking") {
    const booking = db
      .prepare("SELECT id, reference, user_id, payment_status FROM service_bookings WHERE id = ?")
      .get(targetId) as { id: number; reference: string; user_id: number; payment_status: string } | undefined;
    if (!booking) return { error: "Booking not found." };
    const reference = nextReference("OFF");
    db.prepare(
      `INSERT INTO payments (reference, provider, user_id, purpose, booking_id, amount_pesewas, currency, channel, status, gateway_status, gateway_response, paid_at)
       VALUES (?, 'offline', ?, 'booking', ?, ?, 'GHS', 'offline', 'success', 'success', ?, datetime('now'))`
    ).run(reference, booking.user_id, booking.id, amount, method);
    db.prepare("UPDATE service_bookings SET payment_status = 'paid', updated_at = datetime('now') WHERE id = ?").run(booking.id);
    audit(admin.id, "payment.offline", "booking", booking.id, `${formatMoney(amount)} ${method}`);
    await notifyUser(booking.user_id, {
      title: "Payment recorded",
      body: `We recorded your ${formatMoney(amount)} payment (${method}) for booking ${booking.reference}.`,
      link: `/account/bookings/${booking.reference}`,
      type: "payment",
    });
    revalidatePath(`/admin/bookings/${booking.id}`);
    return { success: `Offline payment of ${formatMoney(amount)} recorded.` };
  }

  const order = db.prepare("SELECT id, reference, user_id FROM orders WHERE id = ?").get(targetId) as
    | { id: number; reference: string; user_id: number }
    | undefined;
  if (!order) return { error: "Order not found." };
  const reference = nextReference("OFF");
  db.prepare(
    `INSERT INTO payments (reference, provider, user_id, purpose, order_id, amount_pesewas, currency, channel, status, gateway_status, gateway_response, paid_at)
     VALUES (?, 'offline', ?, 'order', ?, ?, 'GHS', 'offline', 'success', 'success', ?, datetime('now'))`
  ).run(reference, order.user_id, order.id, amount, method);
  db.prepare("UPDATE orders SET payment_status = 'paid', status = CASE WHEN status = 'pending_payment' THEN 'paid' ELSE status END, updated_at = datetime('now') WHERE id = ?").run(
    order.id
  );
  const items = db.prepare("SELECT product_id, quantity, name FROM order_items WHERE order_id = ?").all(order.id) as Array<{
    product_id: number | null;
    quantity: number;
    name: string;
  }>;
  for (const item of items) {
    if (!item.product_id) continue;
    const product = db.prepare("SELECT stock FROM products WHERE id = ?").get(item.product_id) as { stock: number } | undefined;
    if (!product || product.stock < item.quantity) continue;
    db.prepare("UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?").run(item.quantity, item.product_id, item.quantity);
    db.prepare("INSERT INTO inventory_movements (product_id, change, reason, order_id, note) VALUES (?, ?, 'sale', ?, 'Offline payment')").run(
      item.product_id,
      -item.quantity,
      order.id
    );
  }
  audit(admin.id, "payment.offline", "order", order.id, `${formatMoney(amount)} ${method}`);
  await notifyUser(order.user_id, {
    title: "Payment recorded",
    body: `We recorded your ${formatMoney(amount)} payment (${method}) for order ${order.reference}.`,
    link: `/account/orders/${order.reference}`,
    type: "payment",
  });
  revalidatePath(`/admin/orders/${order.id}`);
  return { success: `Offline payment of ${formatMoney(amount)} recorded.` };
}

/* -------------------------------------------------------------------- orders */

function restoreOrderStock(orderId: number, adminId: number) {
  const db = getDb();
  const order = db.prepare("SELECT stock_restored FROM orders WHERE id = ?").get(orderId) as { stock_restored: number } | undefined;
  if (!order || order.stock_restored === 1) return;
  const items = db.prepare("SELECT product_id, quantity FROM order_items WHERE order_id = ?").all(orderId) as Array<{
    product_id: number | null;
    quantity: number;
  }>;
  for (const item of items) {
    if (!item.product_id) continue;
    db.prepare("UPDATE products SET stock = stock + ? WHERE id = ?").run(item.quantity, item.product_id);
    db.prepare(
      "INSERT INTO inventory_movements (product_id, change, reason, order_id, user_id, note) VALUES (?, ?, 'return', ?, ?, 'Order cancelled or refunded')"
    ).run(item.product_id, item.quantity, orderId, adminId);
  }
  db.prepare("UPDATE orders SET stock_restored = 1 WHERE id = ?").run(orderId);
}

export async function updateOrderStatusAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const status = str(formData, "status");
  if (!Number.isInteger(id) || !ORDER_STATUSES.includes(status)) redirect("/admin/orders");
  const db = getDb();
  const order = db.prepare("SELECT id, reference, user_id, status FROM orders WHERE id = ?").get(id) as
    | { id: number; reference: string; user_id: number; status: string }
    | undefined;
  if (!order) redirect("/admin/orders");

  db.prepare("UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, id);
  if (["cancelled", "refunded"].includes(status)) restoreOrderStock(id, admin.id);
  audit(admin.id, "order.status", "order", id, `${order.status} → ${status}`);

  const copy: Record<string, string> = {
    processing: "We are preparing your order.",
    ready_for_collection: "Your order is ready for collection.",
    dispatched: "Your order has been dispatched.",
    out_for_delivery: "Your order is out for delivery.",
    completed: "Your order is complete. Thank you for shopping with us.",
    cancelled: "Your order was cancelled.",
    refunded: "Your order was refunded.",
  };
  if (copy[status] && status !== order.status) {
    await notifyUser(order.user_id, {
      title: `Order ${order.reference}: ${status.replace(/_/g, " ")}`,
      body: copy[status],
      link: `/account/orders/${order.reference}`,
      type: "order",
    });
  }
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${id}`);
  redirect(`/admin/orders/${id}`);
}

export async function cancelOrderAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const reason = str(formData, "reason") || "Cancelled by administrator";
  const db = getDb();
  const order = db.prepare("SELECT id, reference, user_id, status, payment_status FROM orders WHERE id = ?").get(id) as
    | { id: number; reference: string; user_id: number; status: string; payment_status: string }
    | undefined;
  if (!order) return { error: "Order not found." };
  if (["completed", "cancelled", "refunded"].includes(order.status)) return { error: "This order can no longer be cancelled." };

  db.prepare("UPDATE orders SET status = 'cancelled', cancelled_reason = ?, updated_at = datetime('now') WHERE id = ?").run(reason, id);
  restoreOrderStock(id, admin.id);
  audit(admin.id, "order.cancel", "order", id, reason);
  await notifyUser(order.user_id, {
    title: `Order ${order.reference} cancelled`,
    body: `${reason}. Contact us if you have questions about a refund.`,
    link: `/account/orders/${order.reference}`,
    type: "order",
  });
  revalidatePath(`/admin/orders/${id}`);
  return { success: "Order cancelled. Stock was restored where needed." };
}

export async function recordRefundAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const reason = str(formData, "reason") || "Refund approved by administrator";
  const db = getDb();
  const order = db.prepare("SELECT id, reference, user_id FROM orders WHERE id = ?").get(id) as
    | { id: number; reference: string; user_id: number }
    | undefined;
  if (!order) return { error: "Order not found." };
  const payment = db
    .prepare("SELECT id, amount_pesewas FROM payments WHERE order_id = ? AND status = 'success' ORDER BY id DESC LIMIT 1")
    .get(id) as { id: number; amount_pesewas: number } | undefined;
  if (!payment) return { error: "There is no verified payment to refund for this order." };

  db.prepare(
    "INSERT INTO refunds (payment_id, amount_pesewas, reason, status, processed_at) VALUES (?, ?, ?, 'completed', datetime('now'))"
  ).run(payment.id, payment.amount_pesewas, reason);
  db.prepare("UPDATE payments SET status = 'refunded', updated_at = datetime('now') WHERE id = ?").run(payment.id);
  db.prepare("UPDATE orders SET payment_status = 'refunded', status = 'refunded', updated_at = datetime('now') WHERE id = ?").run(id);
  restoreOrderStock(id, admin.id);
  audit(admin.id, "payment.refund", "order", id, formatMoney(payment.amount_pesewas));
  await notifyUser(order.user_id, {
    title: `Refund recorded for ${order.reference}`,
    body: `A refund of ${formatMoney(payment.amount_pesewas)} was recorded. Contact us if you did not receive it.`,
    link: `/account/orders/${order.reference}`,
    type: "payment",
  });
  revalidatePath(`/admin/orders/${id}`);
  return { success: "Refund recorded." };
}

export async function updateOrderNoteAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const note = str(formData, "note");
  if (!note) return { error: "Write a note first." };
  getDb().prepare("UPDATE orders SET admin_notes = ?, updated_at = datetime('now') WHERE id = ?").run(note, id);
  audit(admin.id, "order.note", "order", id);
  revalidatePath(`/admin/orders/${id}`);
  return { success: "Note saved." };
}

export async function updateDispatchAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const note = str(formData, "dispatch");
  if (!note) return { error: "Add the rider or dispatch details." };
  const db = getDb();
  const order = db.prepare("SELECT reference, user_id, status FROM orders WHERE id = ?").get(id) as
    | { reference: string; user_id: number; status: string }
    | undefined;
  if (!order) return { error: "Order not found." };
  db.prepare(
    `UPDATE orders SET status = CASE WHEN status IN ('paid','processing') THEN 'dispatched' ELSE status END,
     admin_notes = COALESCE(admin_notes,'') || ?, updated_at = datetime('now') WHERE id = ?`
  ).run(`\n[dispatch] ${note}`, id);
  audit(admin.id, "order.dispatch", "order", id, note);
  await notifyUser(order.user_id, {
    title: `Order ${order.reference} dispatched`,
    body: note,
    link: `/account/orders/${order.reference}`,
    type: "order",
  });
  revalidatePath(`/admin/orders/${id}`);
  return { success: "Dispatch details saved." };
}

export async function saveShippingAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const name = str(formData, "name");
  const address = str(formData, "address");
  if (!name || !address) return { error: "Enter the name and address." };
  const db = getDb();
  if (formData.get("kind") === "collection") {
    db.prepare("INSERT INTO collection_locations (name, address, active) VALUES (?, ?, 1)").run(name, address);
  } else {
    const fee = toPesewas(str(formData, "fee"));
    db.prepare("INSERT INTO delivery_locations (name, fee_pesewas, active, sort_order) VALUES (?, ?, 1, 99)").run(name, fee);
  }
  audit(admin.id, "content.location_add", "settings", null, name);
  revalidatePath("/admin/content");
  return { success: "Location saved." };
}

export async function deleteLocationAction(formData: FormData) {
  const admin = await requireAdmin();
  const kind = str(formData, "kind");
  const id = Number(formData.get("id"));
  const db = getDb();
  if (kind === "collection") db.prepare("UPDATE collection_locations SET active = 0 WHERE id = ?").run(id);
  else db.prepare("UPDATE delivery_locations SET active = 0 WHERE id = ?").run(id);
  audit(admin.id, "content.location_disable", "settings", id);
  revalidatePath("/admin/content");
  redirect("/admin/content");
}

/* ------------------------------------------------------------------ payments */

export async function markPaymentFailedAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  getDb().prepare("UPDATE payments SET status = 'failed', gateway_status = 'admin_marked_failed', updated_at = datetime('now') WHERE id = ?").run(id);
  audit(admin.id, "payment.mark_failed", "payment", id);
  revalidatePath("/admin/payments");
  redirect("/admin/payments");
}

/* ------------------------------------------------------------------- reviews */

export async function moderateReviewAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const action = str(formData, "status");
  if (!["approved", "hidden", "pending"].includes(action)) redirect("/admin/reviews");
  getDb().prepare("UPDATE reviews SET status = ?, updated_at = datetime('now') WHERE id = ?").run(action, id);
  audit(admin.id, "review.moderate", "review", id, action);
  revalidatePath("/admin/reviews");
  revalidatePath("/reviews");
  redirect("/admin/reviews");
}

export async function respondToReviewAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const response = str(formData, "response");
  if (!response) return { error: "Write a reply first." };
  const db = getDb();
  const review = db.prepare("SELECT user_id FROM reviews WHERE id = ?").get(id) as { user_id: number } | undefined;
  if (!review) return { error: "Review not found." };
  db.prepare("UPDATE reviews SET admin_response = ?, updated_at = datetime('now') WHERE id = ?").run(response, id);
  audit(admin.id, "review.respond", "review", id);
  await notifyUser(review.user_id, {
    title: "We replied to your review",
    body: response.slice(0, 200),
    link: "/account/reviews",
    type: "review",
  });
  revalidatePath("/admin/reviews");
  return { success: "Reply saved." };
}

/* ------------------------------------------------------------------ messages */

export async function adminReplyAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const conversationId = Number(formData.get("conversationId"));
  const parsed = messageSchema.safeParse({ body: str(formData, "body") });
  if (!parsed.success) return { error: "Write a reply first." };
  const db = getDb();
  const conversation = db.prepare("SELECT id, user_id, subject FROM conversations WHERE id = ?").get(conversationId) as
    | { id: number; user_id: number; subject: string }
    | undefined;
  if (!conversation) return { error: "Conversation not found." };
  db.prepare("INSERT INTO messages (conversation_id, sender_id, body) VALUES (?, ?, ?)").run(
    conversation.id,
    admin.id,
    parsed.data.body
  );
  db.prepare("UPDATE conversations SET last_message_at = datetime('now'), status = 'open' WHERE id = ?").run(conversation.id);
  db.prepare(
    `UPDATE messages SET read_at = datetime('now') WHERE conversation_id = ? AND sender_id != ? AND read_at IS NULL`
  ).run(conversation.id, admin.id);
  audit(admin.id, "message.reply", "conversation", conversation.id);
  await notifyUser(conversation.user_id, {
    title: "New message from Revelation Electricals",
    body: parsed.data.body.slice(0, 180),
    link: `/account/messages/${conversation.id}`,
    type: "message",
  });
  revalidatePath(`/admin/messages/${conversation.id}`);
  return { success: "Reply sent to the customer." };
}

export async function toggleConversationStatusAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const db = getDb();
  const convo = db.prepare("SELECT status FROM conversations WHERE id = ?").get(id) as { status: string } | undefined;
  if (convo) {
    db.prepare("UPDATE conversations SET status = ? WHERE id = ?").run(convo.status === "open" ? "closed" : "open", id);
    audit(admin.id, "conversation.status", "conversation", id);
  }
  revalidatePath(`/admin/messages/${id}`);
  redirect(`/admin/messages/${id}`);
}

/* ---------------------------------------------------------------- contact ops */

export async function updateContactStatusAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const status = str(formData, "status");
  if (!["new", "read", "closed"].includes(status)) redirect("/admin/contact");
  getDb().prepare("UPDATE contact_submissions SET status = ? WHERE id = ?").run(status, id);
  audit(admin.id, "contact.status", "contact", id, status);
  revalidatePath("/admin/contact");
  redirect("/admin/contact");
}

/* ------------------------------------------------------------------ settings */

export async function saveSettingsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const keys = [
    "business_name",
    "tagline",
    "motto",
    "hero_headline",
    "hero_subtext",
    "contact_email",
    "contact_phone",
    "whatsapp_number",
    "address",
    "operating_hours",
    "map_embed_url",
    "facebook_url",
    "instagram_url",
    "about_intro",
    "about_mission",
    "about_vision",
    "about_values",
    "appointment_note",
    "delivery_note",
    "collection_note",
    "currency",
  ];
  const values: Record<string, string> = {};
  for (const key of keys) values[key] = str(formData, key);
  for (const flag of ["online_payments_enabled", "pay_after_service_enabled", "announcements_enabled"]) {
    values[flag] = formData.get(flag) ? "1" : "0";
  }
  if (values.contact_phone.length > 30 || values.contact_email.length > 120) {
    return { error: "Contact phone or email is too long." };
  }
  saveSettings(values);
  audit(admin.id, "settings.save", "settings");
  revalidatePath("/admin/content");
  revalidatePath("/");
  return { success: "Settings saved." };
}

export async function saveFaqAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = Number(formData.get("id") || 0);
  const question = str(formData, "question");
  const answer = str(formData, "answer");
  if (question.length < 5 || answer.length < 5) return { error: "Write the question and the answer." };
  const db = getDb();
  if (id) db.prepare("UPDATE faqs SET question = ?, answer = ? WHERE id = ?").run(question, answer, id);
  else db.prepare("INSERT INTO faqs (question, answer, sort_order) VALUES (?, ?, 99)").run(question, answer);
  audit(admin.id, "faq.save", "faq", id || null);
  revalidatePath("/admin/content");
  revalidatePath("/");
  return { success: "FAQ saved." };
}

export async function updateFaqAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const question = str(formData, "question");
  const answer = str(formData, "answer");
  if (!Number.isInteger(id) || question.length < 5 || answer.length < 5) redirect("/admin/content");
  getDb().prepare("UPDATE faqs SET question = ?, answer = ? WHERE id = ?").run(question, answer, id);
  audit(admin.id, "faq.update", "faq", id);
  revalidatePath("/admin/content");
  revalidatePath("/");
  redirect("/admin/content?saved=1");
}

export async function deleteFaqAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  getDb().prepare("DELETE FROM faqs WHERE id = ?").run(id);
  audit(admin.id, "faq.delete", "faq", id);
  revalidatePath("/admin/content");
  redirect("/admin/content");
}

export async function postAnnouncementAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const title = str(formData, "title");
  const body = str(formData, "body");
  if (title.length < 3 || body.length < 3) return { error: "Add a title and a short message." };
  getDb().prepare("INSERT INTO announcements (title, body, active) VALUES (?, ?, 1)").run(title, body);
  audit(admin.id, "announcement.create", "announcement");
  revalidatePath("/admin/content");
  revalidatePath("/");
  return { success: "Announcement published." };
}

export async function toggleAnnouncementAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const db = getDb();
  const row = db.prepare("SELECT active FROM announcements WHERE id = ?").get(id) as { active: number } | undefined;
  if (row) db.prepare("UPDATE announcements SET active = ? WHERE id = ?").run(row.active ? 0 : 1, id);
  audit(admin.id, "announcement.toggle", "announcement", id);
  revalidatePath("/admin/content");
  redirect("/admin/content");
}

export async function updateAvailabilityAction(formData: FormData) {
  const admin = await requireAdmin();
  const db = getDb();
  for (let day = 0; day < 7; day++) {
    const active = formData.get(`active_${day}`) ? 1 : 0;
    const open = str(formData, `open_${day}`) || "08:00";
    const close = str(formData, `close_${day}`) || "17:00";
    const slot = Number(formData.get(`slot_${day}`)) || 60;
    db.prepare(
      `INSERT INTO appointment_availability (weekday, open_time, close_time, slot_minutes, active) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(weekday) DO UPDATE SET open_time = excluded.open_time, close_time = excluded.close_time,
       slot_minutes = excluded.slot_minutes, active = excluded.active`
    ).run(day, open, close, Math.max(30, slot), active);
  }
  audit(admin.id, "settings.availability", "settings");
  revalidatePath("/admin/content");
  redirect("/admin/content?saved=1");
}

/* -------------------------------------------------------------- first admin */

export async function createFirstAdminAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const db = getDb();
  const existing = db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'admin'").get() as { c: number };
  if (existing.c > 0) return { error: "An administrator already exists. Please log in." };
  const name = str(formData, "name");
  const email = str(formData, "email").toLowerCase();
  const password = str(formData, "password");
  if (name.length < 2) return { error: "Enter your name." };
  if (!email.includes("@")) return { error: "Enter a valid email address." };
  if (password.length < 10) return { error: "Use a password of at least 10 characters for the administrator." };
  const info = db
    .prepare("INSERT INTO users (email, password_hash, name, role) VALUES (?, ?, ?, 'admin')")
    .run(email, hashPassword(password), name);
  audit(Number(info.lastInsertRowid), "admin.setup", "user", Number(info.lastInsertRowid));
  await notifyAdmins({ title: "Administrator account created", body: "The first administrator account is ready.", link: "/admin" });
  redirect("/login?next=%2Fadmin");
}

export async function ensureAdminFromEnv(userId: number) {
  const user = await getDb().prepare("SELECT role FROM users WHERE id = ?").get(userId) as { role: string } | undefined;
  return user?.role === "admin";
}

void reviewSchema;
