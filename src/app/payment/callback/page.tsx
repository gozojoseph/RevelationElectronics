import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { paystackConfigured, verifyTransaction } from "@/lib/paystack";
import { announcePaymentSuccess, settleVerifiedPayment } from "@/lib/payments";
import { Alert, ButtonLink, Card } from "@/components/ui";

export const metadata: Metadata = { title: "Payment result" };
export const dynamic = "force-dynamic";

export default async function PaymentCallbackPage({
  searchParams,
}: {
  searchParams: Promise<{ reference?: string; trxref?: string }>;
}) {
  const params = await searchParams;
  const reference = params.reference || params.trxref || "";
  const user = await getCurrentUser();

  let ok = false;
  let message = "";

  if (!reference) {
    message = "No payment reference was found in the link. If you paid, check your account for the order or booking.";
  } else if (!paystackConfigured()) {
    message = "Payment verification is not configured on this server. Please contact the business with your reference.";
  } else {
    try {
      const verification = await verifyTransaction(reference);
      if (verification.status) {
        const result = settleVerifiedPayment(reference, {
          amount: verification.amount,
          currency: verification.currency,
          channel: verification.channel,
          gatewayResponse: verification.gatewayResponse,
          paidAt: verification.paidAt,
        });
        if (result.ok) {
          await announcePaymentSuccess(result);
          ok = true;
          message = "Your payment is verified and confirmed.";
        } else {
          message = `We could not apply this payment: ${result.reason}. Please contact the business.`;
        }
      } else {
        message = "This payment was not successful. You can try again from your account.";
      }
    } catch {
      message = "We could not verify the payment right now. Check your account in a moment, or contact us.";
    }
  }

  const payment = reference
    ? (getDb()
        .prepare("SELECT reference, purpose, order_id, booking_id, amount_pesewas, user_id, status FROM payments WHERE reference = ?")
        .get(reference) as
        | { reference: string; purpose: "order" | "booking"; order_id: number | null; booking_id: number | null; amount_pesewas: number; user_id: number | null; status: string }
        | undefined)
    : undefined;

  let detailHref: string | null = null;
  if (payment && user && payment.user_id === user.id) {
    if (payment.purpose === "order" && payment.order_id) {
      const order = getDb().prepare("SELECT reference FROM orders WHERE id = ?").get(payment.order_id) as
        | { reference: string }
        | undefined;
      if (order) detailHref = `/account/orders/${order.reference}`;
    } else if (payment.purpose === "booking" && payment.booking_id) {
      const booking = getDb().prepare("SELECT reference FROM service_bookings WHERE id = ?").get(payment.booking_id) as
        | { reference: string }
        | undefined;
      if (booking) detailHref = `/account/bookings/${booking.reference}`;
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      <Card className="p-8 text-center">
        <div
          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full text-2xl ${
            ok ? "bg-emerald-100 text-emerald-700" : "bg-gold-100 text-gold-700"
          }`}
          aria-hidden="true"
        >
          {ok ? "✓" : "!"}
        </div>
        <h1 className="mt-4 text-xl font-bold">{ok ? "Payment confirmed" : "Payment not confirmed"}</h1>
        <div className="mt-3">
          <Alert tone={ok ? "success" : "warning"}>{message}</Alert>
        </div>
        <p className="mt-4 text-xs text-navy-500">
          This page shows the result of our own server check with Paystack. A redirect alone never marks an order as paid.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          {detailHref ? (
            <ButtonLink href={detailHref} variant="electric">View details</ButtonLink>
          ) : user ? (
            <ButtonLink href="/account" variant="electric">Go to my account</ButtonLink>
          ) : (
            <ButtonLink href="/login" variant="electric">Log in to see your account</ButtonLink>
          )}
          <Link href="/shop" className="text-sm font-semibold text-navy-600 hover:underline">Continue shopping</Link>
        </div>
      </Card>
    </div>
  );
}
