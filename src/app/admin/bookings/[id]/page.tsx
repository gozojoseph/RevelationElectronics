import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime, formatMoney } from "@/lib/money";
import {
  addBookingNoteAction,
  assignTechnicianAction,
  recordOfflinePaymentAction,
  rescheduleBookingAction,
  setBookingAmountAction,
  updateBookingStatusAction,
} from "@/lib/actions/admin";
import { ActionForm } from "@/components/action-form";
import { Alert, Card, Field, StatusBadge, inputClass } from "@/components/ui";

export const metadata: Metadata = { title: "Booking detail" };
export const dynamic = "force-dynamic";

const STATUSES = ["pending", "confirmed", "assigned", "in_progress", "completed", "cancelled", "rejected"];

export default async function AdminBookingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const bookingId = Number(id);
  if (!Number.isInteger(bookingId)) notFound();
  const db = getDb();

  const booking = db
    .prepare(
      `SELECT b.*, s.name AS service, s.price_pesewas AS base_price, u.name AS account_name, u.email AS account_email, u.id AS account_id
       FROM service_bookings b JOIN services s ON s.id = b.service_id JOIN users u ON u.id = b.user_id WHERE b.id = ?`
    )
    .get(bookingId) as
    | (Record<string, string | number | null> & {
        id: number;
        reference: string;
        service: string;
        base_price: number;
        account_name: string;
        account_email: string;
        account_id: number;
        customer_name: string;
        customer_phone: string;
        customer_email: string | null;
        address: string;
        notes: string | null;
        preferred_date: string;
        preferred_time: string;
        payment_preference: string;
        status: string;
        payment_status: string;
        final_amount_pesewas: number | null;
        admin_notes: string | null;
        assigned_to: string | null;
        created_at: string;
      })
    | undefined;
  if (!booking) notFound();

  const attachments = db
    .prepare("SELECT id, filename, mime FROM booking_attachments WHERE booking_id = ?")
    .all(booking.id) as Array<{ id: number; filename: string; mime: string }>;
  const payments = db
    .prepare("SELECT * FROM payments WHERE booking_id = ? ORDER BY id DESC")
    .all(booking.id) as Array<{ reference: string; amount_pesewas: number; status: string; provider: string; channel: string | null; created_at: string }>;

  const amountDue = booking.final_amount_pesewas ?? booking.base_price;

  return (
    <div className="space-y-4">
      <Link href="/admin/bookings" className="text-sm font-semibold text-electric-700 hover:underline">← All bookings</Link>

      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-navy-400">{booking.reference}</p>
            <h1 className="mt-1 text-xl font-bold">{booking.service}</h1>
            <p className="mt-1 text-sm text-navy-600">{booking.preferred_date} at {booking.preferred_time} · booked {formatDateTime(booking.created_at)}</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="flex gap-1.5"><StatusBadge status={booking.status} /><StatusBadge status={booking.payment_status} /></div>
            <span className="text-sm font-bold">{formatMoney(amountDue)}</span>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-4">
          <Card className="p-4">
            <h2 className="text-base font-bold">Customer and job details</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-navy-500">Account</dt><dd><Link href={`/admin/customers/${booking.account_id}`} className="font-semibold text-electric-700 hover:underline">{booking.account_name}</Link></dd></div>
              <div className="flex justify-between gap-3"><dt className="text-navy-500">Contact name</dt><dd className="text-right">{booking.customer_name}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-navy-500">Phone</dt><dd><a href={`tel:${booking.customer_phone}`} className="font-semibold text-electric-700">{booking.customer_phone}</a></dd></div>
              <div className="flex justify-between gap-3"><dt className="text-navy-500">Email</dt><dd className="text-right">{booking.customer_email || booking.account_email}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-navy-500">Address</dt><dd className="max-w-[60%] text-right">{booking.address}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-navy-500">Payment preference</dt><dd className="font-medium">{booking.payment_preference === "online" ? "Online" : "Pay after service"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-navy-500">Technician</dt><dd>{booking.assigned_to || "Not assigned"}</dd></div>
            </dl>
            {booking.notes ? (
              <div className="mt-3 rounded-lg bg-navy-50 p-3 text-sm"><p className="font-semibold text-navy-700">Customer description</p><p className="mt-1 whitespace-pre-line text-navy-700">{booking.notes}</p></div>
            ) : null}
          </Card>

          {attachments.length > 0 ? (
            <Card className="p-4">
              <h2 className="text-base font-bold">Customer photos</h2>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {attachments.map((a) => (
                  <a key={a.id} href={`/api/uploads/${a.id}`} target="_blank" rel="noopener noreferrer" className="relative aspect-square overflow-hidden rounded-lg border border-navy-100">
                    <Image src={`/api/uploads/${a.id}`} alt={a.filename} fill sizes="120px" className="object-cover" unoptimized />
                  </a>
                ))}
              </div>
            </Card>
          ) : null}

          <Card className="p-4">
            <h2 className="text-base font-bold">Payments</h2>
            {payments.length === 0 ? <p className="mt-2 text-sm text-navy-500">No payments recorded.</p> : (
              <table className="mt-2 w-full text-sm">
                <thead className="text-left text-xs text-navy-500"><tr><th className="py-1">Reference</th><th>Amount</th><th>Type</th><th>Status</th></tr></thead>
                <tbody className="divide-y divide-navy-100">
                  {payments.map((p) => (
                    <tr key={p.reference}>
                      <td className="py-1.5 font-mono text-xs">{p.reference}</td>
                      <td>{formatMoney(p.amount_pesewas)}</td>
                      <td className="text-xs">{p.provider} {p.channel ? `· ${p.channel}` : ""}</td>
                      <td><StatusBadge status={p.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>

          <Card className="p-4">
            <h2 className="text-base font-bold">Internal notes</h2>
            {booking.admin_notes ? <pre className="mt-2 max-h-40 overflow-auto rounded-lg bg-navy-50 p-3 text-xs whitespace-pre-wrap text-navy-700">{booking.admin_notes}</pre> : <p className="mt-2 text-sm text-navy-500">No notes yet.</p>}
            <div className="mt-3">
              <ActionForm action={addBookingNoteAction} submitLabel="Add note" variant="outline">
                <input type="hidden" name="id" value={booking.id} />
                <Field label="Note" htmlFor="note"><textarea id="note" name="note" rows={2} required className={inputClass} /></Field>
              </ActionForm>
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="p-4">
            <h2 className="text-base font-bold">Update status</h2>
            <form action={updateBookingStatusAction} className="mt-2 space-y-2">
              <input type="hidden" name="id" value={booking.id} />
              <select name="status" defaultValue={booking.status} className={inputClass}>
                {STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}
              </select>
              <input name="note" placeholder="Optional note for the record" className={inputClass} />
              <button type="submit" className="w-full rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-navy-800">Save status</button>
              <p className="text-xs text-navy-500">The customer is notified when the status changes.</p>
            </form>
          </Card>

          <Card className="p-4">
            <h2 className="text-base font-bold">Final service amount</h2>
            <div className="mt-2">
              <ActionForm action={setBookingAmountAction} submitLabel="Save and request payment">
                <input type="hidden" name="id" value={booking.id} />
                <Field label="Final amount (GHS)" htmlFor="amount">
                  <input id="amount" name="amount" inputMode="decimal" defaultValue={((booking.final_amount_pesewas ?? booking.base_price) / 100).toFixed(2)} className={inputClass} />
                </Field>
              </ActionForm>
            </div>
          </Card>

          <Card className="p-4">
            <h2 className="text-base font-bold">Reschedule</h2>
            <div className="mt-2">
              <ActionForm action={rescheduleBookingAction} submitLabel="Reschedule" variant="outline">
                <input type="hidden" name="id" value={booking.id} />
                <Field label="New date" htmlFor="date"><input id="date" name="date" type="date" defaultValue={booking.preferred_date} required className={inputClass} /></Field>
                <Field label="New time" htmlFor="time"><input id="time" name="time" type="time" defaultValue={booking.preferred_time} required className={inputClass} /></Field>
              </ActionForm>
            </div>
          </Card>

          <Card className="p-4">
            <h2 className="text-base font-bold">Assign technician</h2>
            <div className="mt-2">
              <ActionForm action={assignTechnicianAction} submitLabel="Assign" variant="outline">
                <input type="hidden" name="id" value={booking.id} />
                <Field label="Technician name" htmlFor="technician"><input id="technician" name="technician" defaultValue={booking.assigned_to ?? ""} required className={inputClass} /></Field>
              </ActionForm>
            </div>
          </Card>

          <Card className="p-4">
            <h2 className="text-base font-bold">Record offline payment</h2>
            <p className="mt-1 text-xs text-navy-500">Cash, bank transfer or Mobile Money paid outside Paystack. This marks the booking paid.</p>
            <div className="mt-2">
              <ActionForm action={recordOfflinePaymentAction} submitLabel="Record payment" variant="outline">
                <input type="hidden" name="purpose" value="booking" />
                <input type="hidden" name="targetId" value={booking.id} />
                <Field label="Amount received (GHS)" htmlFor="offlineAmount"><input id="offlineAmount" name="amount" inputMode="decimal" className={inputClass} required /></Field>
                <Field label="Method" htmlFor="offlineMethod">
                  <select id="offlineMethod" name="method" className={inputClass}>
                    <option>Cash</option>
                    <option>Mobile Money</option>
                    <option>Bank transfer</option>
                    <option>Other</option>
                  </select>
                </Field>
              </ActionForm>
            </div>
          </Card>

          <Card className="p-4">
            <h2 className="text-base font-bold">Customer contact</h2>
            <p className="mt-1 text-sm text-navy-600">{booking.account_email}</p>
            <a href={`tel:${booking.customer_phone}`} className="mt-1 inline-block text-sm font-semibold text-electric-700">Call {booking.customer_phone}</a>
            <Link href="/admin/messages" className="mt-2 block text-sm font-semibold text-electric-700 hover:underline">Open messages</Link>
          </Card>
        </div>
      </div>

      <Alert tone="info">Status and payment status are separate. Online payments are marked paid only after Paystack verification.</Alert>
    </div>
  );
}
