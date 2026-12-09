import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime, formatMoney } from "@/lib/money";
import { Card, EmptyState, StatusBadge } from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata: Metadata = { title: "My payments" };
export const dynamic = "force-dynamic";

export default async function PaymentsPage() {
  const user = await requireUser("/account/payments");
  const payments = getDb()
    .prepare(
      `SELECT p.*, o.reference AS order_ref, b.reference AS booking_ref
       FROM payments p LEFT JOIN orders o ON o.id = p.order_id LEFT JOIN service_bookings b ON b.id = p.booking_id
       WHERE p.user_id = ? ORDER BY p.id DESC LIMIT 100`
    )
    .all(user.id) as Array<{
    id: number;
    reference: string;
    purpose: string;
    amount_pesewas: number;
    status: string;
    channel: string | null;
    created_at: string;
    paid_at: string | null;
    order_ref: string | null;
    booking_ref: string | null;
  }>;

  const paid = payments.filter((p) => p.status === "success").reduce((s, p) => s + p.amount_pesewas, 0);

  return (
    <div>
      <h2 className="text-xl font-bold">My payments</h2>
      <p className="mt-1 text-sm text-navy-500">Verified payments only count towards your total.</p>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Card className="p-4"><p className="text-xs font-semibold tracking-wide text-navy-500 uppercase">Total paid</p><p className="mt-1 text-lg font-bold">{formatMoney(paid)}</p></Card>
        <Card className="p-4"><p className="text-xs font-semibold tracking-wide text-navy-500 uppercase">Transactions</p><p className="mt-1 text-lg font-bold">{payments.length}</p></Card>
        <Card className="p-4"><p className="text-xs font-semibold tracking-wide text-navy-500 uppercase">Failed</p><p className="mt-1 text-lg font-bold">{payments.filter((p) => p.status === "failed").length}</p></Card>
      </div>

      {payments.length === 0 ? (
        <div className="mt-6">
          <EmptyState title="No payments yet" description="Your payments for bookings and orders will appear here." icon={<Icon name="wallet" className="h-10 w-10" />} />
        </div>
      ) : (
        <div className="mt-5 overflow-x-auto rounded-xl border border-navy-100 bg-white">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-navy-50 text-left text-xs font-semibold tracking-wide text-navy-500 uppercase">
              <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">For</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-100">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-mono text-xs">{p.reference}</td>
                  <td className="px-4 py-3">
                    {p.purpose === "order" && p.order_ref ? (
                      <Link href={`/account/orders/${p.order_ref}`} className="text-electric-700 hover:underline">Order {p.order_ref}</Link>
                    ) : p.booking_ref ? (
                      <Link href={`/account/bookings/${p.booking_ref}`} className="text-electric-700 hover:underline">Booking {p.booking_ref}</Link>
                    ) : (
                      <span className="text-navy-500">{p.purpose}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-semibold">{formatMoney(p.amount_pesewas)}</td>
                  <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                  <td className="px-4 py-3 text-xs text-navy-500">{formatDateTime(p.paid_at ?? p.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
