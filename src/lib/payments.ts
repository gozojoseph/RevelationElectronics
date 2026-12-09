import "server-only";
import { getDb } from "./db";
import { notifyAdmins, notifyUser } from "./notify";
import { formatMoney } from "./money";

type PaymentRow = {
  id: number;
  reference: string;
  user_id: number | null;
  purpose: "order" | "booking";
  order_id: number | null;
  booking_id: number | null;
  amount_pesewas: number;
  currency: string;
  status: string;
};

export type SettleResult =
  | { ok: false; reason: string }
  | { ok: true; alreadySettled: boolean; purpose: "order" | "booking"; orderId: number | null; bookingId: number | null };

/**
 * Marks a verified payment as successful and updates the related order or booking.
 * Safe to call more than once (webhook + browser redirect may both call it).
 */
export function settleVerifiedPayment(
  reference: string,
  details: { amount: number; currency: string; channel?: string; gatewayResponse?: string; paidAt?: string }
): SettleResult {
  const db = getDb();
  const payment = db.prepare("SELECT * FROM payments WHERE reference = ?").get(reference) as PaymentRow | undefined;
  if (!payment) return { ok: false, reason: "Unknown payment reference" };
  if (payment.status === "success") {
    return {
      ok: true,
      alreadySettled: true,
      purpose: payment.purpose,
      orderId: payment.order_id,
      bookingId: payment.booking_id,
    };
  }
  if (details.currency && details.currency !== payment.currency) {
    return { ok: false, reason: "Currency mismatch" };
  }
  if (details.amount !== payment.amount_pesewas) {
    return { ok: false, reason: "Amount mismatch" };
  }

  const run = db.transaction(() => {
    db.prepare(
      `UPDATE payments SET status = 'success', gateway_status = 'success', gateway_response = ?,
        channel = ?, paid_at = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(details.gatewayResponse ?? "success", details.channel ?? null, details.paidAt ?? new Date().toISOString(), payment.id);

    if (payment.purpose === "order" && payment.order_id) {
      const order = db
        .prepare("SELECT * FROM orders WHERE id = ?")
        .get(payment.order_id) as { id: number; reference: string; status: string } | undefined;
      if (order && order.status === "pending_payment") {
        db.prepare(
          "UPDATE orders SET status = 'paid', payment_status = 'paid', updated_at = datetime('now') WHERE id = ?"
        ).run(order.id);
        const items = db
          .prepare("SELECT product_id, quantity, name FROM order_items WHERE order_id = ?")
          .all(order.id) as Array<{ product_id: number | null; quantity: number; name: string }>;
        for (const item of items) {
          if (!item.product_id) continue;
          const product = db.prepare("SELECT stock FROM products WHERE id = ?").get(item.product_id) as
            | { stock: number }
            | undefined;
          if (!product || product.stock < item.quantity) {
            db.prepare("UPDATE orders SET admin_notes = COALESCE(admin_notes, '') || ? WHERE id = ?").run(
              `\n[stock] Not enough stock for ${item.name}. Please contact the customer.`,
              order.id
            );
            continue;
          }
          db.prepare("UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?").run(
            item.quantity,
            item.product_id,
            item.quantity
          );
          db.prepare(
            "INSERT INTO inventory_movements (product_id, change, reason, order_id, note) VALUES (?, ?, 'sale', ?, ?)"
          ).run(item.product_id, -item.quantity, order.id, `Order ${order.reference}`);
        }
      }
    }

    if (payment.purpose === "booking" && payment.booking_id) {
      db.prepare(
        "UPDATE service_bookings SET payment_status = 'paid', updated_at = datetime('now') WHERE id = ?"
      ).run(payment.booking_id);
    }
  });
  run();

  return {
    ok: true,
    alreadySettled: false,
    purpose: payment.purpose,
    orderId: payment.order_id,
    bookingId: payment.booking_id,
  };
}

/** Side effects that need async work (notifications) run after the transaction commits. */
export async function announcePaymentSuccess(result: SettleResult) {
  if (!result.ok || result.alreadySettled) return;
  const db = getDb();
  if (result.purpose === "order" && result.orderId) {
    const order = db
      .prepare("SELECT user_id, reference, total_pesewas FROM orders WHERE id = ?")
      .get(result.orderId) as { user_id: number; reference: string; total_pesewas: number } | undefined;
    if (order) {
      await notifyUser(order.user_id, {
        title: "Payment received",
        body: `We received ${formatMoney(order.total_pesewas)} for order ${order.reference}. We will start processing it now.`,
        link: `/account/orders/${order.reference}`,
        type: "payment",
      });
      await notifyAdmins({
        title: "New paid order",
        body: `Order ${order.reference} was paid.`,
        link: `/admin/orders`,
        type: "order",
      });
    }
  }
  if (result.purpose === "booking" && result.bookingId) {
    const booking = db
      .prepare("SELECT user_id, reference, payment_status FROM service_bookings WHERE id = ?")
      .get(result.bookingId) as { user_id: number; reference: string } | undefined;
    if (booking) {
      await notifyUser(booking.user_id, {
        title: "Booking payment received",
        body: `We received your online payment for booking ${booking.reference}.`,
        link: `/account/bookings/${booking.reference}`,
        type: "payment",
      });
      await notifyAdmins({
        title: "Paid service booking",
        body: `Booking ${booking.reference} was paid online.`,
        link: `/admin/bookings`,
        type: "booking",
      });
    }
  }
}
