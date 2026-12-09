import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime } from "@/lib/money";
import { customerReplyAction, markConversationRead } from "@/lib/actions/messages";
import { ActionForm } from "@/components/action-form";
import { AutoRefresh } from "@/components/auto-refresh";
import { Card, Field, inputClass } from "@/components/ui";

export const metadata: Metadata = { title: "Conversation" };
export const dynamic = "force-dynamic";

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const conversationId = Number(id);
  if (!Number.isInteger(conversationId)) notFound();
  const user = await requireUser("/account/messages");
  const db = getDb();

  const conversation = db
    .prepare("SELECT id, subject, status FROM conversations WHERE id = ? AND user_id = ?")
    .get(conversationId, user.id) as { id: number; subject: string; status: string } | undefined;
  if (!conversation) notFound();

  await markConversationRead(conversationId);

  const messages = db
    .prepare(
      `SELECT m.id, m.body, m.created_at, m.sender_id, u.name AS sender, u.role
       FROM messages m JOIN users u ON u.id = m.sender_id
       WHERE m.conversation_id = ? ORDER BY m.id ASC`
    )
    .all(conversationId) as Array<{ id: number; body: string; created_at: string; sender_id: number; sender: string; role: string }>;

  return (
    <div className="max-w-2xl">
      <AutoRefresh seconds={30} />
      <Link href="/account/messages" className="text-sm font-semibold text-electric-700 hover:underline">← Messages</Link>

      <Card className="mt-3 flex max-h-[70vh] flex-col">
        <div className="border-b border-navy-100 p-4">
          <h2 className="text-base font-bold">{conversation.subject}</h2>
          <p className="text-xs text-navy-500">
            Conversation #{conversation.id} · {conversation.status}. This page refreshes every 30 seconds.
          </p>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {messages.map((m) => {
            const mine = m.sender_id === user.id;
            return (
              <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm ${mine ? "bg-electric-600 text-white" : "bg-navy-50 text-navy-800"}`}>
                  <p className="text-[11px] font-semibold opacity-80">
                    {mine ? "You" : m.role === "admin" ? "Revelation Electricals" : m.sender}
                  </p>
                  <p className="mt-0.5 whitespace-pre-line">{m.body}</p>
                  <p className={`mt-1 text-[10px] ${mine ? "text-white/70" : "text-navy-400"}`}>{formatDateTime(m.created_at)}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="border-t border-navy-100 p-4">
          <ActionForm action={customerReplyAction} submitLabel="Send reply" pendingLabel="Sending…">
            <input type="hidden" name="conversationId" value={conversation.id} />
            <Field label="Reply" htmlFor="body">
              <textarea id="body" name="body" rows={3} required maxLength={2000} className={inputClass} />
            </Field>
          </ActionForm>
        </div>
      </Card>
    </div>
  );
}
