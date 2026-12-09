import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime, formatMoney } from "@/lib/money";
import { cancelBookingAction, payBookingAction } from "@/lib/actions/booking";
import { submitReviewAction } from "@/lib/actions/shop";
import { ActionForm } from "@/components/action-form";
import { Alert, Card, Field, StatusBadge, inputClass } from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata: Metadata = { title: "Booking details" };
export const dynamic = "force-dynamic";

const STEPS = ["pending", "confirmed", "assigned", "in_progress", "completed"];
const STEP_LABELS: Record<string, string> = {
  pending: "Received",
  confirmed: "Confirmed",
  assigned: "Team assigned",
  in_progress: "Work in progress",
  completed: "Completed",
};

export default async function BookingDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ reference: string }>;
  searchParams: Promise<{ new?: string; payment?: string }>;
}) {
  const { reference } = await params;
  const flags = await searchParams;
  const user = await requireUser(`/account/bookings/${reference}`);
  const db = getDb();

  const booking = db
    .prepare(
      `SELECT b.*, s.name AS service, s.slug AS service_slug, s.price_pesewas AS service_price, s.pricing_type
       FROM service_bookings b JOIN services s ON s.id = b.service_id
       WHERE b.reference = ? AND b.user_id = ?`
    )
    .get(reference, user.id) as
    | {
        id: number;
        reference: string;
        service: string;
        service_slug: string;
        service_price: number;
        pricing_type: string;
        customer_name: string;
        customer_phone: string;
        address: string;
        notes: string | null;
        preferred_date: string;
        preferred_time: string;
        payment_preference: string;
        status: string;
        payment_status: string;
        final_amount_pesewas: number | null;
        created_at: string;
      }
    | undefined;
  if (!booking) notFound();

  const attachments = db
    .prepare("SELECT id, filename, mime FROM booking_attachments WHERE booking_id = ?")
    .all(booking.id) as Array<{ id: number; filename: string; mime: string }>;

  const payments = db
    .prepare("SELECT reference, amount_pesewas, status, channel, created_at, paid_at FROM payments WHERE booking_id = ? ORDER BY id DESC")
    .all(booking.id) as Array<{ reference: string; amount_pesewas: number; status: string; channel: string | null; created_at: string; paid_at: string | null }>;

  const review = db.prepare("SELECT id, status, rating FROM reviews WHERE booking_id = ?").get(booking.id) as
    | { id: number; status: string; rating: number }
    | undefined;

  const stepIndex = STEPS.indexOf(booking.status);
  const amountDue =
    booking.status === "completed" && booking.final_amount_pesewas
      ? booking.final_amount_pesewas
      : booking.service_price;

  return (
    <div className="space-y-4">
      <Link href="/account/bookings" className="text-sm font-semibold text-electric-700 hover:underline">
        ← All bookings
      </Link>

      {flags.new ? (
        <Alert tone="success">
          Your booking is received. We will confirm it during business hours. You can follow the status on this page.
        </Alert>
      ) : null}
      {flags.payment === "failed" ? (
        <Alert tone="error">
          The payment could not be started. Your booking is saved as unpaid. You can try again below or pay after service.
        </Alert>
      ) : null}
      {flags.payment === "unavailable" ? (
        <Alert tone="warning">Online payment is not configured on this server. Please contact the business to pay.</Alert>
      ) : null}

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-navy-400">{booking.reference}</p>
            <h2 className="mt-1 text-xl font-bold">{booking.service}</h2>
            <p className="mt-1 text-sm text-navy-600">
              {booking.preferred_date} at {booking.preferred_time}
            </p>
            <p className="mt-0.5 text-xs text-navy-500">Booked {formatDateTime(booking.created_at)}</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <StatusBadge status={booking.status} />
            <StatusBadge status={booking.payment_status} />
          </div>
        </div>

        {["cancelled", "rejected"].includes(booking.status) ? (
          <div className="mt-4">
            <Alert tone="error">This booking was {booking.status}. Contact us if you need help.</Alert>
          </div>
        ) : (
          <ol className="mt-6 grid grid-cols-5 gap-1 text-center text-[10px] sm:text-xs">
            {STEPS.map((step, i) => (
              <li key={step}>
                <div className={`mx-auto flex h-7 w-7 items-center justify-center rounded-full ${i <= stepIndex ? "bg-emerald-600 text-white" : "bg-navy-100 text-navy-400"}`}>
                  {i <= stepIndex ? <Icon name="check" className="h-3.5 w-3.5" /> : i + 1}
                </div>
                <p className={`mt-1.5 font-semibold ${i <= stepIndex ? "text-navy-900" : "text-navy-400"}`}>{STEP_LABELS[step]}</p>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4">
          <Card className="p-5">
            <h3 className="text-base font-bold">Your booking details</h3>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-4"><dt className="text-navy-500">Name</dt><dd className="text-right font-medium">{booking.customer_name}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-navy-500">Phone</dt><dd className="text-right font-medium">{booking.customer_phone}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-navy-500">Address</dt><dd className="max-w-[65%] text-right font-medium">{booking.address}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-navy-500">Payment method</dt><dd className="text-right font-medium">{booking.payment_preference === "online" ? "Online (Paystack)" : "After service"}</dd></div>
              <div className="flex justify-between gap-4">
                <dt className="text-navy-500">Amount</dt>
                <dd className="text-right font-bold">
                  {booking.final_amount_pesewas ? formatMoney(booking.final_amount_pesewas) : formatMoney(booking.service_price)}
                </dd>
              </div>
              {booking.notes ? <div className="border-t border-navy-100 pt-2"><dt className="text-navy-500">Your description</dt><dd className="mt-1 whitespace-pre-line text-navy-800">{booking.notes}</dd></div> : null}
            </dl>
          </Card>

          {attachments.length > 0 ? (
            <Card className="p-5">
              <h3 className="text-base font-bold">Your photos</h3>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {attachments.map((a) => (
                  <a key={a.id} href={`/api/uploads/${a.id}`} target="_blank" rel="noopener noreferrer" className="relative aspect-square overflow-hidden rounded-lg border border-navy-100 bg-navy-50">
                    <Image src={`/api/uploads/${a.id}`} alt={a.filename} fill sizes="120px" className="object-cover" unoptimized />
                  </a>
                ))}
              </div>
              <p className="mt-2 text-xs text-navy-500">These photos are private. Only you and our team can open them.</p>
            </Card>
          ) : null}

          {booking.status === "completed" ? (
            <Card className="p-5">
              <h3 className="text-base font-bold">Rate this service</h3>
              {review ? (
                <p className="mt-2 text-sm text-navy-600">
                  You rated this service {review.rating} out of 5. Status: {review.status}.
                </p>
              ) : (
                <div className="mt-3">
                  <ActionForm action={submitReviewAction} submitLabel="Send review" pendingLabel="Sending…">
                    <input type="hidden" name="kind" value="service" />
                    <input type="hidden" name="bookingId" value={booking.id} />
                    <Field label="Rating" htmlFor="rating">
                      <select id="rating" name="rating" required className={inputClass} defaultValue="5">
                        <option value="5">5 — Excellent</option>
                        <option value="4">4 — Good</option>
                        <option value="3">3 — Fair</option>
                        <option value="2">2 — Poor</option>
                        <option value="1">1 — Bad</option>
                      </select>
                    </Field>
                    <Field label="Title (optional)" htmlFor="title"><input id="title" name="title" maxLength={120} className={inputClass} /></Field>
                    <Field label="Your review" htmlFor="body"><textarea id="body" name="body" rows={3} required className={inputClass} /></Field>
                  </ActionForm>
                </div>
              )}
            </Card>
          ) : null}
        </div>

        <div className="space-y-4">
          <Card className="p-5">
            <h3 className="text-base font-bold">Payment</h3>
            <p className="mt-1 text-sm text-navy-600">
              {booking.payment_status === "paid"
                ? "This booking is paid. Thank you."
                : `Amount due: ${formatMoney(amountDue)}`}
            </p>
            {booking.payment_status !== "paid" && booking.status !== "cancelled" ? (
              <form action={payBookingAction} className="mt-3">
                <input type="hidden" name="reference" value={booking.reference} />
                <button type="submit" className="w-full rounded-lg bg-electric-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-electric-700">
                  Pay {formatMoney(amountDue)} now
                </button>
              </form>
            ) : null}
            {payments.length > 0 ? (
              <ul className="mt-4 space-y-2 border-t border-navy-100 pt-3 text-xs">
                {payments.map((p) => (
                  <li key={p.reference} className="flex items-center justify-between gap-2">
                    <span className="text-navy-600">{p.reference}</span>
                    <span className="flex items-center gap-1.5">
                      <StatusBadge status={p.status} />
                      <span className="font semibold">{formatMoney(p.amount_pesewas)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </Card>

          <Card className="p-5">
            <h3 className="text-base font-bold">Need to change something?</h3>
            <p className="mt-1 text-sm text-navy-600">Message our team to reschedule or ask about the work.</p>
            <Link
              href={`/account/messages/new?subject=${encodeURIComponent(`Booking ${booking.reference}`)}`}
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-navy-200 px-4 py-2.5 text-sm font-semibold text-navy-800 hover:bg-navy-50"
            >
              <Icon name="message" className="h-4 w-4" />
              Message the team
            </Link>
            {["pending", "confirmed", "assigned"].includes(booking.status) ? (
              <form action={cancelBookingAction} className="mt-2">
                <input type="hidden" name="reference" value={booking.reference} />
                <button type="submit" className="w-full rounded-lg border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50">
                  Cancel this booking
                </button>
              </form>
            ) : null}
          </Card>
        </div>
      </div>
    </div>
  );
}
