import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime } from "@/lib/money";
import { Card, EmptyState, StatusBadge, inputClass } from "@/components/ui";

export const metadata: Metadata = { title: "Messages" };
export const dynamic = "force-dynamic";

export default async function AdminMessagesPage({ searchParams }: { searchParams: Promise<{ q?: string; unread?: string }> }) {
  await requireAdmin();
  const { q, unread } = await searchParams;
  const db = getDb();
  const where: string[] = ["1 = 1"];
  const args: Array<string | number> = [];
  if (q) {
    where.push("(c.subject LIKE ? OR u.name LIKE ? OR u.email LIKE ?)");
    args.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  const conversations = db
    .prepare(
      `SELECT c.id, c.subject, c.status, c.last_message_at, u.name AS customer, u.email,
        (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id AND m.sender_id != (SELECT id FROM users WHERE role = 'admin' LIMIT 1) AND m.read_at IS NULL) AS unread,
        (SELECT body FROM messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_body
       FROM conversations c JOIN users u ON u.id = c.user_id
       WHERE ${where.join(" AND ")} ORDER BY c.last_message_at DESC LIMIT 100`
    )
    .all(...args) as Array<{
    id: number;
    subject: string;
    status: string;
    last_message_at: string;
    customer: string;
    email: string;
    unread: number;
    last_body: string | null;
  }>;
  const filtered = unread === "1" ? conversations.filter((c) => c.unread > 0) : conversations;

  return (
    <div>
      <h1 className="text-xl font-bold">Messages</h1>
      <p className="text-sm text-navy-500">Customer conversations. Replies are saved and the customer is notified.</p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <form action="/admin/messages" className="flex gap-2">
          <input name="q" defaultValue={q ?? ""} placeholder="Search subject, customer or email" className={`${inputClass} sm:w-72`} />
          <button type="submit" className="rounded-lg bg-navy-900 px-3 py-2 text-sm font-semibold text-white">Search</button>
        </form>
        <Link href={unread === "1" ? "/admin/messages" : "/admin/messages?unread=1"}
          className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${unread === "1" ? "border-navy-900 bg-navy-900 text-white" : "border-navy-200 bg-white text-navy-700"}`}>
          Unread only
        </Link>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6"><EmptyState title="No conversations" description="Customer messages will appear here." /></div>
      ) : (
        <ul className="mt-4 space-y-2">
          {filtered.map((c) => (
            <li key={c.id}>
              <Link href={`/admin/messages/${c.id}`}>
                <Card className="p-4 transition hover:border-electric-200">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 text-sm font-semibold text-navy-900">
                        {c.subject}
                        {c.unread > 0 ? <span className="rounded-full bg-gold-500 px-1.5 py-0.5 text-[10px] font-bold text-navy-950">{c.unread} unread</span> : null}
                      </p>
                      <p className="text-xs text-navy-500">{c.customer} · {c.email}</p>
                      <p className="mt-1 truncate text-sm text-navy-600">{c.last_body}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <StatusBadge status={c.status} />
                      <span className="text-[11px] text-navy-400">{formatDateTime(c.last_message_at)}</span>
                    </div>
                  </div>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
