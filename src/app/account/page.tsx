import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime, formatMoney } from "@/lib/money";
import { Card, MiniStat, StatusBadge } from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata: Metadata = { title: "My account" };
export const dynamic = "force-dynamic";

export default async function AccountOverviewPage() {
  const user = await requireUser();
  const db = getDb();

  const bookingStats = db
    .prepare(
      `SELECT COUNT(*) AS total,
        SUM(CASE WHEN status IN ('pending','confirmed','assigned','in_progress') THEN 1 ELSE 0 END) AS active,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed
       FROM service_bookings WHERE user_id = ?`
    )
    .get(user.id) as { total: number; active: number | null; completed: number | null };

  const orderStats = db
    .prepare(
      `SELECT COUNT(*) AS total,
        SUM(CASE WHEN status IN ('paid','processing','ready_for_collection','dispatched','out_for_delivery') THEN 1 ELSE 0 END) AS active
       FROM orders WHERE user_id = ?`
    )
    .get(user.id) as { total: number; active: number | null };

  const spent = db
    .prepare("SELECT COALESCE(SUM(amount_pesewas),0) AS total FROM payments WHERE user_id = ? AND status = 'success'")
    .get(user.id) as { total: number };

  const messages = (
    db
      .prepare(
        `SELECT COUNT(*) AS c FROM messages m JOIN conversations c ON c.id = m.conversation_id
         WHERE c.user_id = ? AND m.sender_id != ? AND m.read_at IS NULL`
      )
      .get(user.id, user.id) as { c: number }
  ).c;

  const bookings = db
    .prepare(
      `SELECT b.reference, b.preferred_date, b.preferred_time, b.status, b.payment_status, s.name AS service
       FROM service_bookings b JOIN services s ON s.id = b.service_id
       WHERE b.user_id = ? ORDER BY b.id DESC LIMIT 4`
    )
    .all(user.id) as Array<{ reference: string; preferred_date: string; preferred_time: string; status: string; payment_status: string; service: string }>;

  const orders = db
    .prepare(
      `SELECT reference, status, payment_status, total_pesewas, created_at FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 4`
    )
    .all(user.id) as Array<{ reference: string; status: string; payment_status: string; total_pesewas: number; created_at: string }>;

  const notifications = db
    .prepare("SELECT id, title, body, link, created_at FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 4")
    .all(user.id) as Array<{ id: number; title: string; body: string | null; link: string | null; created_at: string }>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MiniStat label="Bookings" value={String(bookingStats.total)} hint={`${bookingStats.active ?? 0} active`} icon={<Icon name="wrench" />} />
        <MiniStat label="Orders" value={String(orderStats.total)} hint={`${orderStats.active ?? 0} in progress`} icon={<Icon name="box" />} />
        <MiniStat label="Paid to date" value={formatMoney(spent.total)} icon={<Icon name="wallet" />} />
        <MiniStat label="Unread messages" value={String(messages)} hint={messages ? "Reply from the team" : "Nothing new"} icon={<Icon name="message" />} />
      </div>

      <Card className="p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">Recent bookings</h2>
          <Link href="/account/bookings" className="text-sm font-semibold text-electric-700 hover:underline">All bookings</Link>
        </div>
        {bookings.length === 0 ? (
          <p className="mt-3 text-sm text-navy-500">
            No bookings yet.{" "}
            <Link href="/services" className="font-semibold text-electric-700 hover:underline">Book a service</Link>
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-navy-100">
            {bookings.map((b) => (
              <li key={b.reference} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <Link href={`/account/bookings/${b.reference}`} className="text-sm font-semibold text-navy-900 hover:text-electric-700">
                    {b.service}
                  </Link>
                  <p className="text-xs text-navy-500">{b.reference} · {b.preferred_date} at {b.preferred_time}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={b.payment_status} />
                  <StatusBadge status={b.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Recent orders</h2>
            <Link href="/account/orders" className="text-sm font-semibold text-electric-700 hover:underline">All orders</Link>
          </div>
          {orders.length === 0 ? (
            <p className="mt-3 text-sm text-navy-500">
              No orders yet.{" "}
              <Link href="/shop" className="font-semibold text-electric-700 hover:underline">Visit the shop</Link>
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-navy-100">
              {orders.map((o) => (
                <li key={o.reference} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <Link href={`/account/orders/${o.reference}`} className="text-sm font-semibold text-navy-900 hover:text-electric-700">
                      {o.reference}
                    </Link>
                    <p className="text-xs text-navy-500">{formatDateTime(o.created_at)} · {formatMoney(o.total_pesewas)}</p>
                  </div>
                  <StatusBadge status={o.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Notifications</h2>
            <Link href="/account/notifications" className="text-sm font-semibold text-electric-700 hover:underline">See all</Link>
          </div>
          {notifications.length === 0 ? (
            <p className="mt-3 text-sm text-navy-500">No notifications yet.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {notifications.map((n) => (
                <li key={n.id} className="border-l-2 border-gold-400 pl-3">
                  <Link href={n.link || "/account"} className="text-sm font-semibold text-navy-900 hover:text-electric-700">{n.title}</Link>
                  {n.body ? <p className="text-xs text-navy-600">{n.body}</p> : null}
                  <p className="text-[11px] text-navy-400">{formatDateTime(n.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
