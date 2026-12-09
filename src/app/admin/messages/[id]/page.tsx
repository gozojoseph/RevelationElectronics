import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime } from "@/lib/money";
import { adminReplyAction, toggleConversationStatusAction } from "@/lib/actions/admin";
import { ActionForm } from "@/components/action-form";
import { AutoRefresh } from "@/components/auto-refresh";
import { Card, Field, inputClass } from "@/components/ui";

export const metadata: Metadata = { title: "Conversation" };
export const dynamic = "force-dynamic";

export default async function AdminConversationPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const conversationId = Number(id);
  if (!Number.isInteger(conversationId)) notFound();
  const db = getDb();

  const conversation = db
    .prepare(
      `SELECT c.*, u.name AS customer, u.email, u.phone, u.id AS customer_id FROM conversations c
       JOIN users u ON u.id = c.user_id WHERE c.id = ?`
    )
    .get(conversationId) as
    | { id: number; subject: string; status: string; customer: string; email: string; phone: string | null; customer_id: number }
    | undefined;
  if (!conversation) notFound();

  db.prepare("UPDATE messages SET read_at = datetime('now') WHERE conversation_id = ? AND read_at IS NULL AND sender_id NOT IN (SELECT id FROM users WHERE role = 'admin')").run(
    conversationId
  );

  const messages = db
    .prepare(
      `SELECT m.id, m.body, m.created_at, u.name AS sender, u.role FROM messages m JOIN users u ON u.id = m.sender_id
       WHERE m.conversation_id = ? ORDER BY m.id ASC`
    )
    .all(conversationId) as Array<{ id: number; body: string; created_at: string; sender: string; role: string }>;

  return (
    <div className="max-w-3xl">
      <AutoRefresh seconds={30} />
      <Link href="/admin/messages" className="text-sm font-semibold text-electric-700 hover:underline">← Messages</Link>

      <Card className="mt-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold">{conversation.subject}</h1>
            <p className="text-sm text-navy-600">
              <Link href={`/admin/customers/${conversation.customer_id}`} className="font-semibold text-electric-700 hover:underline">{conversation.customer}</Link>
              {" · "}{conversation.email}{conversation.phone ? ` · ${conversation.phone}` : ""}
            </p>
            <p className="text-xs text-navy-500">Status: {conversation.status}. This page refreshes every 30 seconds.</p>
          </div>
          <form action={toggleConversationStatusAction}>
            <input type="hidden" name="id" value={conversation.id} />
            <button type="submit" className="rounded-md border border-navy-200 px-2.5 py-1.5 text-xs font-semibold text-navy-700 hover:bg-navy-50">
              {conversation.status === "open" ? "Mark closed" : "Reopen"}
            </button>
          </form>
        </div>
      </Card>

      <Card className="mt-3">
        <div className="max-h-[55vh] space-y-3 overflow-y-auto p-4">
          {messages.map((m) => {
            const admin = m.role === "admin";
            return (
              <div key={m.id} className={`flex ${admin ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-sm ${admin ? "bg-navy-900 text-white" : "bg-navy-50 text-navy-800"}`}>
                  <p className="text-[11px] font-semibold opacity-80">{admin ? "You" : m.sender}</p>
                  <p className="mt-0.5 whitespace-pre-line">{m.body}</p>
                  <p className={`mt-1 text-[10px] ${admin ? "text-white/60" : "text-navy-400"}`}>{formatDateTime(m.created_at)}</p>
                </div>
              </div>
            );
          })}
        </div>
        <div className="border-t border-navy-100 p-4">
          <ActionForm action={adminReplyAction} submitLabel="Send reply" pendingLabel="Sending…">
            <input type="hidden" name="conversationId" value={conversation.id} />
            <Field label="Reply to customer" htmlFor="body">
              <textarea id="body" name="body" rows={3} required maxLength={2000} className={inputClass} />
            </Field>
          </ActionForm>
        </div>
      </Card>
    </div>
  );
}
