import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime } from "@/lib/money";
import { markAllNotificationsReadAction, markNotificationReadAction } from "@/lib/actions/notifications";
import { Card, EmptyState } from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata: Metadata = { title: "Notifications" };
export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const user = await requireUser("/account/notifications");
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 100")
    .all(user.id) as Array<{ id: number; title: string; body: string | null; link: string | null; type: string; read_at: string | null; created_at: string }>;
  const unread = rows.filter((r) => !r.read_at).length;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Notifications</h2>
          <p className="text-sm text-navy-500">{unread} unread of {rows.length}</p>
        </div>
        {unread > 0 ? (
          <form action={markAllNotificationsReadAction}>
            <button type="submit" className="rounded-lg border border-navy-200 bg-white px-3.5 py-2 text-sm font-semibold text-navy-800 hover:bg-navy-50">
              Mark all as read
            </button>
          </form>
        ) : null}
      </div>

      {rows.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No notifications yet"
            description="Booking updates, order progress and replies from our team will appear here."
            icon={<Icon name="bell" className="h-10 w-10" />}
          />
        </div>
      ) : (
        <ul className="mt-5 space-y-2">
          {rows.map((n) => (
            <li key={n.id}>
              <Card className={`p-4 ${n.read_at ? "opacity-80" : "border-l-4 border-l-gold-400"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-navy-900">{n.title}</p>
                    {n.body ? <p className="mt-0.5 text-sm text-navy-600">{n.body}</p> : null}
                    <p className="mt-1 text-[11px] text-navy-400">{formatDateTime(n.created_at)}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {n.link ? (
                      <form action={markNotificationReadAction}>
                        <input type="hidden" name="id" value={n.id} />
                        <input type="hidden" name="link" value={n.link} />
                        <button type="submit" className="text-xs font-semibold text-electric-700 hover:underline">Open</button>
                      </form>
                    ) : null}
                    {!n.read_at ? (
                      <form action={markNotificationReadAction}>
                        <input type="hidden" name="id" value={n.id} />
                        <button type="submit" className="text-xs font-semibold text-navy-500 hover:underline">Mark read</button>
                      </form>
                    ) : null}
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-xs text-navy-500">
        <Link href="/account/settings" className="font-semibold text-electric-700 hover:underline">Notification settings</Link>{" "}
        let you turn on browser notifications for this device.
      </p>
    </div>
  );
}
