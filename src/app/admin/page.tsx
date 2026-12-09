import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime, formatMoney } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { Card, MiniStat, StatusBadge } from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata: Metadata = { title: "Admin overview" };
export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  await requireAdmin();
  const db = getDb();
  const one = <T,>(sql: string, ...args: Array<string | number>): T => db.prepare(sql).get(...args) as T;

  const customers = one<{ c: number }>("SELECT COUNT(*) AS c FROM users WHERE role = 'customer' AND deleted_at IS NULL").c;
  const bookings = one<{ total: number; pending: number; completed: number }>(
    `SELECT COUNT(*) AS total,
      SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
      SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed
     FROM service_bookings`
  );
  const orders = one<{ total: number; pending: number }>(
    `SELECT COUNT(*) AS total,
      SUM(CASE WHEN status IN ('paid','processing','ready_for_collection','dispatched','out_for_delivery') THEN 1 ELSE 0 END) AS pending
     FROM orders`
  );
  const revenue = one<{ service: number; product: number; refunds: number }>(
    `SELECT
      (SELECT COALESCE(SUM(amount_pesewas),0) FROM payments WHERE purpose = 'booking' AND status = 'success') AS service,
      (SELECT COALESCE(SUM(amount_pesewas),0) FROM payments WHERE purpose = 'order' AND status = 'success') AS product,
      (SELECT COALESCE(SUM(amount_pesewas),0) FROM refunds WHERE status = 'completed') AS refunds`
  );
  const outstanding = one<{ booking_due: number; order_due: number }>(
    `SELECT
      (SELECT COALESCE(SUM(COALESCE(final_amount_pesewas, 0)),0) FROM service_bookings WHERE payment_status != 'paid' AND status = 'completed') AS booking_due,
      (SELECT COALESCE(SUM(total_pesewas),0) FROM orders WHERE payment_status = 'unpaid' AND status = 'pending_payment') AS order_due`
  );

  const unreadMessages = one<{ c: number }>(
    "SELECT COUNT(*) AS c FROM messages WHERE sender_id NOT IN (SELECT id FROM users WHERE role = 'admin') AND read_at IS NULL"
  ).c;
  const pendingReviews = one<{ c: number }>("SELECT COUNT(*) AS c FROM reviews WHERE status = 'pending'").c;
  const newContacts = one<{ c: number }>("SELECT COUNT(*) AS c FROM contact_submissions WHERE status = 'new'").c;

  const lowStock = db
    .prepare("SELECT id, name, stock, low_stock_threshold FROM products WHERE active = 1 AND deleted_at IS NULL AND stock <= low_stock_threshold ORDER BY stock ASC LIMIT 6")
    .all() as Array<{ id: number; name: string; stock: number; low_stock_threshold: number }>;

  const recentOrders = db
    .prepare("SELECT id, reference, customer_name, total_pesewas, status, created_at FROM orders ORDER BY id DESC LIMIT 5")
    .all() as Array<{ id: number; reference: string; customer_name: string; total_pesewas: number; status: string; created_at: string }>;

  const recentBookings = db
    .prepare(
      `SELECT b.id, b.reference, b.customer_name, b.preferred_date, b.preferred_time, b.status, s.name AS service
       FROM service_bookings b JOIN services s ON s.id = b.service_id ORDER BY b.id DESC LIMIT 5`
    )
    .all() as Array<{ id: number; reference: string; customer_name: string; preferred_date: string; preferred_time: string; status: string; service: string }>;

  const recentPayments = db
    .prepare("SELECT reference, amount_pesewas, status, purpose, created_at FROM payments ORDER BY id DESC LIMIT 6")
    .all() as Array<{ reference: string; amount_pesewas: number; status: string; purpose: string; created_at: string }>;

  const settings = getSettings();
  const missing = [
    !settings.contact_phone && "contact phone",
    !settings.contact_email && "contact email",
    !settings.address && "business address",
    !process.env.PAYSTACK_SECRET_KEY && "Paystack secret key",
    !process.env.NEXT_PUBLIC_SITE_URL && "site URL",
  ].filter(Boolean) as string[];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Business overview</h1>
        <p className="text-sm text-navy-500">Figures below use verified payments only. Refunds are shown separately.</p>
      </div>

      {missing.length > 0 ? (
        <Card className="border-gold-300 bg-gold-50 p-4">
          <p className="text-sm font-semibold text-gold-900">Setup still needed: {missing.join(", ")}.</p>
          <p className="mt-1 text-xs text-gold-800">
            Add business details in <Link href="/admin/content" className="font-semibold underline">Site content</Link>. Payment keys go in the server
            environment file.
          </p>
        </Card>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MiniStat label="Customers" value={String(customers)} icon={<Icon name="users" />} />
        <MiniStat label="Bookings" value={String(bookings.total)} hint={`${bookings.pending ?? 0} awaiting review`} icon={<Icon name="wrench" />} />
        <MiniStat label="Orders" value={String(orders.total)} hint={`${orders.pending ?? 0} active`} icon={<Icon name="box" />} />
        <MiniStat label="Completed services" value={String(bookings.completed ?? 0)} icon={<Icon name="check" />} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MiniStat label="Service revenue" value={formatMoney(revenue.service)} hint="Verified payments" />
        <MiniStat label="Product sales" value={formatMoney(revenue.product)} hint="Verified payments" />
        <MiniStat label="Refunds" value={formatMoney(revenue.refunds)} hint="Recorded refunds" />
        <MiniStat label="Gross total" value={formatMoney(revenue.service + revenue.product - revenue.refunds)} hint="Sales less refunds" />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <MiniStat label="Outstanding: services" value={formatMoney(outstanding.booking_due)} hint="Completed, not paid" />
        <MiniStat label="Outstanding: orders" value={formatMoney(outstanding.order_due)} hint="Unpaid orders" />
        <MiniStat label="Unread messages" value={String(unreadMessages)} hint={`${newContacts} new contact messages`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Recent bookings</h2>
            <Link href="/admin/bookings" className="text-sm font-semibold text-electric-700 hover:underline">All bookings</Link>
          </div>
          {recentBookings.length === 0 ? <p className="mt-3 text-sm text-navy-500">No bookings yet.</p> : (
            <ul className="mt-2 divide-y divide-navy-100">
              {recentBookings.map((b) => (
                <li key={b.id} className="py-2">
                  <div className="flex items-center justify-between gap-2">
                    <Link href={`/admin/bookings/${b.id}`} className="text-sm font-semibold text-navy-900 hover:text-electric-700">
                      {b.service}
                    </Link>
                    <StatusBadge status={b.status} />
                  </div>
                  <p className="text-xs text-navy-500">{b.customer_name} · {b.preferred_date} {b.preferred_time} · {b.reference}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Recent orders</h2>
            <Link href="/admin/orders" className="text-sm font-semibold text-electric-700 hover:underline">All orders</Link>
          </div>
          {recentOrders.length === 0 ? <p className="mt-3 text-sm text-navy-500">No orders yet.</p> : (
            <ul className="mt-2 divide-y divide-navy-100">
              {recentOrders.map((o) => (
                <li key={o.id} className="py-2">
                  <div className="flex items-center justify-between gap-2">
                    <Link href={`/admin/orders/${o.id}`} className="text-sm font-semibold text-navy-900 hover:text-electric-700">
                      {o.reference} · {formatMoney(o.total_pesewas)}
                    </Link>
                    <StatusBadge status={o.status} />
                  </div>
                  <p className="text-xs text-navy-500">{o.customer_name} · {formatDateTime(o.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Low stock</h2>
            <Link href="/admin/products" className="text-sm font-semibold text-electric-700 hover:underline">Manage stock</Link>
          </div>
          {lowStock.length === 0 ? <p className="mt-3 text-sm text-navy-500">All active products are above their low-stock level.</p> : (
            <ul className="mt-2 divide-y divide-navy-100">
              {lowStock.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <Link href={`/admin/products/${p.id}`} className="font-medium text-navy-800 hover:text-electric-700">{p.name}</Link>
                  <span className={`font-bold ${p.stock === 0 ? "text-red-600" : "text-gold-700"}`}>{p.stock} left</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Recent transactions</h2>
            <Link href="/admin/payments" className="text-sm font-semibold text-electric-700 hover:underline">All payments</Link>
          </div>
          {recentPayments.length === 0 ? <p className="mt-3 text-sm text-navy-500">No payments yet.</p> : (
            <ul className="mt-2 divide-y divide-navy-100">
              {recentPayments.map((p) => (
                <li key={p.reference} className="flex items-center justify-between gap-2 py-2 text-xs">
                  <span className="font-mono text-navy-700">{p.reference}</span>
                  <span className="flex items-center gap-1.5">
                    <StatusBadge status={p.status} />
                    <span className="font-semibold">{formatMoney(p.amount_pesewas)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="flex flex-wrap gap-3 text-sm">
        <Link href="/admin/reviews" className="rounded-lg border border-navy-200 bg-white px-3 py-2 font-semibold text-navy-800 hover:bg-navy-50">
          Reviews waiting: {pendingReviews}
        </Link>
        <Link href="/admin/contact" className="rounded-lg border border-navy-200 bg-white px-3 py-2 font-semibold text-navy-800 hover:bg-navy-50">
          New contact messages: {newContacts}
        </Link>
      </div>
    </div>
  );
}
