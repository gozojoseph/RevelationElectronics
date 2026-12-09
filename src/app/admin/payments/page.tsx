import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime, formatMoney } from "@/lib/money";
import { markPaymentFailedAction } from "@/lib/actions/admin";
import { Card, EmptyState, StatusBadge } from "@/components/ui";

export const metadata: Metadata = { title: "Payments" };
export const dynamic = "force-dynamic";

export default async function AdminPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; purpose?: string }>;
}) {
  await requireAdmin();
  const { status, purpose } = await searchParams;
  const where: string[] = ["1 = 1"];
  const args: string[] = [];
  if (status) {
    where.push("p.status = ?");
    args.push(status);
  }
  if (purpose) {
    where.push("p.purpose = ?");
    args.push(purpose);
  }
  const payments = getDb()
    .prepare(
      `SELECT p.*, o.reference AS order_ref, b.reference AS booking_ref, u.name AS customer
       FROM payments p LEFT JOIN orders o ON o.id = p.order_id LEFT JOIN service_bookings b ON b.id = p.booking_id
       LEFT JOIN users u ON u.id = p.user_id
       WHERE ${where.join(" AND ")} ORDER BY p.id DESC LIMIT 200`
    )
    .all(...args) as Array<{
    id: number;
    reference: string;
    purpose: string;
    amount_pesewas: number;
    status: string;
    provider: string;
    channel: string | null;
    order_ref: string | null;
    booking_ref: string | null;
    customer: string | null;
    created_at: string;
    paid_at: string | null;
  }>;

  const sum = payments.filter((p) => p.status === "success").reduce((s, p) => s + p.amount_pesewas, 0);
  const events = getDb()
    .prepare("SELECT event_id, processed_at FROM payment_events ORDER BY id DESC LIMIT 10")
    .all() as Array<{ event_id: string; processed_at: string }>;

  return (
    <div>
      <h1 className="text-xl font-bold">Payments</h1>
      <p className="text-sm text-navy-500">{payments.length} transactions in this view · verified total {formatMoney(sum)}.</p>

      <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
        {[["", "All"], ["success", "Success"], ["pending", "Pending"], ["failed", "Failed"], ["refunded", "Refunded"]].map(([value, label]) => (
          <Link key={label} href={value ? `/admin/payments?status=${value}` : "/admin/payments"}
            className={`rounded-full border px-3 py-1.5 font-semibold ${(status ?? "") === value ? "border-navy-900 bg-navy-900 text-white" : "border-navy-200 bg-white text-navy-700"}`}>
            {label}
          </Link>
        ))}
        <span className="mx-1 text-navy-300">|</span>
        {[["order", "Orders"], ["booking", "Bookings"]].map(([value, label]) => (
          <Link key={label} href={`/admin/payments?purpose=${value}`}
            className={`rounded-full border px-3 py-1.5 font-semibold ${purpose === value ? "border-navy-900 bg-navy-900 text-white" : "border-navy-200 bg-white text-navy-700"}`}>
            {label}
          </Link>
        ))}
      </div>

      {payments.length === 0 ? (
        <div className="mt-6"><EmptyState title="No payments in this view" description="Payments appear here after checkout or a recorded offline payment." /></div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-xl border border-navy-100 bg-white">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-navy-50 text-left text-xs font-semibold tracking-wide text-navy-500 uppercase">
              <tr><th className="px-3 py-3">Reference</th><th className="px-3 py-3">Customer</th><th className="px-3 py-3">For</th><th className="px-3 py-3">Amount</th><th className="px-3 py-3">Channel</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Date</th><th className="px-3 py-3" /></tr>
            </thead>
            <tbody className="divide-y divide-navy-100">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-3 py-2.5 font-mono text-xs">{p.reference}</td>
                  <td className="px-3 py-2.5 text-xs">{p.customer ?? "—"}</td>
                  <td className="px-3 py-2.5 text-xs">
                    {p.order_ref ? <Link href={`/admin/orders?q=${p.order_ref}`} className="text-electric-700 hover:underline">Order {p.order_ref}</Link> :
                     p.booking_ref ? <Link href="/admin/bookings" className="text-electric-700 hover:underline">Booking {p.booking_ref}</Link> : "—"}
                  </td>
                  <td className="px-3 py-2.5 font-semibold">{formatMoney(p.amount_pesewas)}</td>
                  <td className="px-3 py-2.5 text-xs">{p.provider}{p.channel ? ` · ${p.channel}` : ""}</td>
                  <td className="px-3 py-2.5"><StatusBadge status={p.status} /></td>
                  <td className="px-3 py-2.5 text-xs text-navy-500">{formatDateTime(p.paid_at ?? p.created_at)}</td>
                  <td className="px-3 py-2.5">
                    {p.status === "pending" ? (
                      <form action={markPaymentFailedAction}>
                        <input type="hidden" name="id" value={p.id} />
                        <button type="submit" className="text-xs font-semibold text-red-600 hover:underline">Mark failed</button>
                      </form>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Card className="mt-4 p-4">
        <h2 className="text-base font-bold">Recent webhook events</h2>
        {events.length === 0 ? (
          <p className="mt-2 text-sm text-navy-500">
            No webhook events stored yet. Add your webhook URL in the Paystack dashboard: <code className="rounded bg-navy-50 px-1">/api/paystack/webhook</code>
          </p>
        ) : (
          <ul className="mt-2 space-y-1 text-xs text-navy-600">
            {events.map((e) => <li key={e.event_id} className="font-mono">{e.event_id} · {formatDateTime(e.processed_at)}</li>)}
          </ul>
        )}
      </Card>
    </div>
  );
}
