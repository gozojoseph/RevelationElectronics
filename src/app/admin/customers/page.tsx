import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDate, formatMoney } from "@/lib/money";
import { Card, inputClass } from "@/components/ui";

export const metadata: Metadata = { title: "Customers" };
export const dynamic = "force-dynamic";

export default async function AdminCustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const { q } = await searchParams;
  const customers = getDb()
    .prepare(
      `SELECT u.id, u.name, u.email, u.phone, u.created_at,
        (SELECT COUNT(*) FROM service_bookings b WHERE b.user_id = u.id) AS bookings,
        (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS orders,
        (SELECT COALESCE(SUM(p.amount_pesewas),0) FROM payments p WHERE p.user_id = u.id AND p.status = 'success') AS paid
       FROM users u WHERE u.role = 'customer' AND u.deleted_at IS NULL
       ${q ? "AND (u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)" : ""}
       ORDER BY u.id DESC LIMIT 100`
    )
    .all(...(q ? [`%${q}%`, `%${q}%`, `%${q}%`] : [])) as Array<{
    id: number;
    name: string;
    email: string;
    phone: string | null;
    created_at: string;
    bookings: number;
    orders: number;
    paid: number;
  }>;

  return (
    <div>
      <h1 className="text-xl font-bold">Customers</h1>
      <p className="text-sm text-navy-500">Account details only. Passwords are never shown.</p>

      <form action="/admin/customers" className="mt-4 flex gap-2">
        <input name="q" defaultValue={q ?? ""} placeholder="Search name, email or phone" className={`${inputClass} sm:w-80`} />
        <button type="submit" className="rounded-lg bg-navy-900 px-3 py-2 text-sm font-semibold text-white">Search</button>
      </form>

      <div className="mt-4 overflow-x-auto rounded-xl border border-navy-100 bg-white">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-navy-50 text-left text-xs font-semibold tracking-wide text-navy-500 uppercase">
            <tr><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Contact</th><th className="px-4 py-3">Bookings</th><th className="px-4 py-3">Orders</th><th className="px-4 py-3">Paid</th><th className="px-4 py-3">Joined</th></tr>
          </thead>
          <tbody className="divide-y divide-navy-100">
            {customers.map((c) => (
              <tr key={c.id} className="hover:bg-navy-50/50">
                <td className="px-4 py-3"><Link href={`/admin/customers/${c.id}`} className="font-semibold text-navy-900 hover:text-electric-700">{c.name}</Link></td>
                <td className="px-4 py-3 text-xs text-navy-600">{c.email}<br />{c.phone ?? "No phone"}</td>
                <td className="px-4 py-3">{c.bookings}</td>
                <td className="px-4 py-3">{c.orders}</td>
                <td className="px-4 py-3 font-semibold">{formatMoney(c.paid)}</td>
                <td className="px-4 py-3 text-xs text-navy-500">{formatDate(c.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {customers.length === 0 ? <p className="p-4 text-sm text-navy-500">No customers match this search.</p> : null}
      </div>
      <Card className="mt-4 p-4 text-xs text-navy-500">
        Customer accounts are created by the customer. There is no public administrator registration.
      </Card>
    </div>
  );
}
