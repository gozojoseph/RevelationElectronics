import { getDb } from "@/lib/db";
import { verifyTransaction, verifyWebhookSignature } from "@/lib/paystack";
import { announcePaymentSuccess, settleVerifiedPayment } from "@/lib/payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PaystackEvent = {
  event: string;
  data?: {
    reference?: string;
    amount?: number;
    currency?: string;
    channel?: string;
    gateway_response?: string;
    paid_at?: string;
    status?: string;
  };
};

export async function POST(request: Request) {
  const raw = await request.text();
  const signature = request.headers.get("x-paystack-signature");
  if (!verifyWebhookSignature(raw, signature)) {
    return new Response("Invalid signature", { status: 401 });
  }

  let event: PaystackEvent;
  try {
    event = JSON.parse(raw) as PaystackEvent;
  } catch {
    return new Response("Invalid payload", { status: 400 });
  }

  const reference = event.data?.reference ?? "";
  const eventId = `${event.event}:${reference}:${event.data?.status ?? ""}`;
  const db = getDb();

  const inserted = db
    .prepare("INSERT OR IGNORE INTO payment_events (provider, event_id, reference, payload) VALUES ('paystack', ?, ?, ?)")
    .run(eventId, reference || null, raw);
  if (inserted.changes === 0) {
    return Response.json({ status: "duplicate", received: true });
  }

  try {
    if (event.event === "charge.success" && reference) {
      // Never trust the webhook body alone: verify with Paystack first.
      const verification = await verifyTransaction(reference);
      if (verification.status && verification.reference === reference) {
        const result = settleVerifiedPayment(reference, {
          amount: verification.amount,
          currency: verification.currency,
          channel: verification.channel,
          gatewayResponse: verification.gatewayResponse,
          paidAt: verification.paidAt,
        });
        await announcePaymentSuccess(result);
      }
    } else if (event.event === "charge.failed" || event.event === "transaction.failed") {
      db.prepare(
        "UPDATE payments SET status = 'failed', gateway_status = 'failed', updated_at = datetime('now') WHERE reference = ? AND status = 'pending'"
      ).run(reference);
    } else if (event.event === "refund.processed") {
      const payment = db.prepare("SELECT * FROM payments WHERE reference = ?").get(reference) as
        | { id: number; order_id: number | null; booking_id: number | null; amount_pesewas: number }
        | undefined;
      if (payment) {
        db.prepare("UPDATE payments SET status = 'refunded', updated_at = datetime('now') WHERE id = ?").run(payment.id);
        if (payment.order_id) {
          db.prepare("UPDATE orders SET payment_status = 'refunded', updated_at = datetime('now') WHERE id = ?").run(payment.order_id);
        }
        if (payment.booking_id) {
          db.prepare("UPDATE service_bookings SET payment_status = 'refunded', updated_at = datetime('now') WHERE id = ?").run(
            payment.booking_id
          );
        }
        db.prepare(
          "INSERT INTO refunds (payment_id, amount_pesewas, reason, status, processed_at) VALUES (?, ?, ?, 'completed', datetime('now'))"
        ).run(payment.id, payment.amount_pesewas, "Refund confirmed by Paystack webhook");
      }
    }
  } catch (error) {
    db.prepare("UPDATE payment_events SET payload = ? WHERE event_id = ?").run(
      raw + `\n/* processing error: ${error instanceof Error ? error.message : "unknown"} */`,
      eventId
    );
    // Return 200 so Paystack does not retry a payload we have already stored.
    return Response.json({ status: "stored_with_error", received: true });
  }

  return Response.json({ status: "ok", received: true });
}
