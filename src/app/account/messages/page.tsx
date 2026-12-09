import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime } from "@/lib/money";
import { ButtonLink, Card, EmptyState, StatusBadge } from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata: Metadata = { title: "Messages" };
export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  const user = await requireUser("/account/messages");
  const conversations = getDb()
    .prepare(
      `SELECT c.id, c.subject, c.status, c.last_message_at,
        (SELECT body FROM messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_body,
        (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id AND m.sender_id != ? AND m.read_at IS NULL) AS unread
       FROM conversations c WHERE c.user_id = ? ORDER BY c.last_message_at DESC`
    )
    .all(user.id, user.id) as Array<{
    id: number;
    subject: string;
    status: string;
    last_message_at: string;
    last_body: string | null;
    unread: number;
  }>;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Messages</h2>
        <ButtonLink href="/account/messages/new" variant="electric">New message</ButtonLink>
      </div>
      <p className="mt-1 text-sm text-navy-500">Talk to our team about a booking, an order or a product.</p>

      {conversations.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No messages yet"
            description="Start a conversation and our team will reply during business hours."
            icon={<Icon name="message" className="h-10 w-10" />}
            action={<ButtonLink href="/account/messages/new" variant="electric">Start a conversation</ButtonLink>}
          />
        </div>
      ) : (
        <ul className="mt-5 space-y-2">
          {conversations.map((c) => (
            <li key={c.id}>
              <Link href={`/account/messages/${c.id}`} className="block">
                <Card className="p-4 transition hover:border-electric-200 hover:shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 text-sm font-semibold text-navy-900">
                        {c.subject}
                        {c.unread > 0 ? (
                          <span className="rounded-full bg-gold-500 px-1.5 py-0.5 text-[10px] font-bold text-navy-950">{c.unread} new</span>
                        ) : null}
                      </p>
                      <p className="mt-1 truncate text-sm text-navy-600">{c.last_body}</p>
                      <p className="mt-1 text-[11px] text-navy-400">{formatDateTime(c.last_message_at)}</p>
                    </div>
                    <StatusBadge status={c.status} />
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
