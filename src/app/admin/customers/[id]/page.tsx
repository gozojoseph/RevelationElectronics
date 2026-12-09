import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDate, formatDateTime, formatMoney } from "@/lib/money";
import { Card, StatusBadge } from "@/components/ui";

export const metadata: Metadata = { title: "Customer" };
export const dynamic = "force-dynamic";

export default async function AdminCustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const customerId = Number(id);
  if (!Number.isInteger(customerId)) notFound();
  const db = getDb();

  const customer = db
    .prepare("SELECT id, name, email, phone, created_at, role FROM users WHERE id = ? AND deleted_at IS NULL")
    .get(customerId) as { id: number; name: string; email: string; phone: string | null; created_at: string; role: string } | undefined;
  if (!customer) notFound();

  const bookings = db
    .prepare(
      `SELECT b.id, b.reference, b.preferred_date, b.status, b.payment_status, s.name AS service
       FROM service_bookings b JOIN services s ON s.id = b.service_id WHERE b.user_id = ? ORDER BY b.id DESC LIMIT 20`
    )
    .all(customerId) as Array<{ id: number; reference: string; preferred_date: string; status: string; payment_status: string; service: string }>;
  const orders = db
    .prepare("SELECT id, reference, total_pesewas, status, payment_status, created_at FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 20")
    .all(customerId) as Array<{ id: number; reference: string; total_pesewas: number; status: string; payment_status: string; created_at: string }>;
  const payments = db
    .prepare("SELECT reference, amount_pesewas, purpose, status, created_at FROM payments WHERE user_id = ? ORDER BY id DESC LIMIT 20")
    .all(customerId) as Array<{ reference: string; amount_pesewas: number; purpose: string; status: string; created_at: string }>;
  const conversations = db
    .prepare("SELECT id, subject, status, last_message_at FROM conversations WHERE user_id = ? ORDER BY last_message_at DESC")
    .all(customerId) as Array<{ id: number; subject: string; status: string; last_message_at: string }>;

  return (
    <div className="space-y-4">
      <Link href="/admin/customers" className="text-sm font-semibold text-electric-700 hover:underline">← Customers</Link>
      <Card className="p-5">
        <h1 className="text-xl font-bold">{customer.name}</h1>
        <p className="text-sm text-navy-600">{customer.email}{customer.phone ? ` · ${customer.phone}` : ""}</p>
        <p className="mt-1 text-xs text-navy-500">Account created {formatDate(customer.created_at)} · Role: {customer.role}</p>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <h2 className="text-base font-bold">Service bookings</h2>
          {bookings.length === 0 ? <p className="mt-2 text-sm text-navy-500">No bookings.</p> : (
            <ul className="mt-2 divide-y divide-navy-100">
              {bookings.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <Link href={`/admin/bookings/${b.id}`} className="font-medium text-navy-800 hover:text-electric-700">{b.service}</Link>
                  <span className="flex items-center gap-1.5 text-xs text-navy-500">{b.preferred_date}<StatusBadge status={b.status} /></span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-4">
          <h2 className="text-base font-bold">Orders</h2>
          {orders.length === 0 ? <p className="mt-2 text-sm text-navy-500">No orders.</p> : (
            <ul className="mt-2 divide-y divide-navy-100">
              {orders.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <Link href={`/admin/orders/${o.id}`} className="font-medium text-navy-800 hover:text-electric-700">{o.reference}</Link>
                  <span className="flex items-center gap-1.5 text-xs">{formatMoney(o.total_pesewas)}<StatusBadge status={o.status} /></span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-4">
          <h2 className="text-base font-bold">Payments</h2>
          {payments.length === 0 ? <p className="mt-2 text-sm text-navy-500">No payments.</p> : (
            <ul className="mt-2 space-y-1.5 text-xs">
              {payments.map((p) => (
                <li key={p.reference} className="flex items-center justify-between gap-2">
                  <span className="font-mono text-navy-700">{p.reference}</span>
                  <span className="flex items-center gap-1.5">{formatMoney(p.amount_pesewas)}<StatusBadge status={p.status} /></span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-4">
          <h2 className="text-base font-bold">Conversations</h2>
          {conversations.length === 0 ? <p className="mt-2 text-sm text-navy-500">No messages.</p> : (
            <ul className="mt-2 space-y-2 text-sm">
              {conversations.map((c) => (
                <li key={c.id}>
                  <Link href={`/admin/messages/${c.id}`} className="font-medium text-electric-700 hover:underline">{c.subject}</Link>
                  <p className="text-xs text-navy-400">{formatDateTime(c.last_message_at)} · {c.status}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
