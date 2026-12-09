"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { getCurrentUser, requireUser } from "@/lib/auth";
import { notifyAdmins } from "@/lib/notify";
import { messageSchema } from "@/lib/validation";
import { rateLimit } from "@/lib/rate-limit";
import type { ActionState } from "@/lib/action-state";

export async function startConversationAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser("/account/messages");
  if (!rateLimit(`message:${user.id}`, 20, 60 * 60 * 1000)) {
    return { error: "You have sent many messages. Please wait a little before sending more." };
  }
  const subject = String(formData.get("subject") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  if (subject.length < 3) return { error: "Add a short subject for your message." };
  const parsed = messageSchema.safeParse({ body });
  if (!parsed.success) return { error: "Write a message before sending." };

  const db = getDb();
  const info = db.prepare("INSERT INTO conversations (user_id, subject) VALUES (?, ?)").run(user.id, subject.slice(0, 150));
  const conversationId = Number(info.lastInsertRowid);
  db.prepare("INSERT INTO messages (conversation_id, sender_id, body) VALUES (?, ?, ?)").run(
    conversationId,
    user.id,
    parsed.data.body
  );
  await notifyAdmins({
    title: "New customer message",
    body: `${user.name}: ${parsed.data.body.slice(0, 140)}`,
    link: `/admin/messages/${conversationId}`,
    type: "message",
  });
  revalidatePath("/account/messages");
  redirect(`/account/messages/${conversationId}`);
}

export async function customerReplyAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser("/account/messages");
  const conversationId = Number(formData.get("conversationId"));
  const parsed = messageSchema.safeParse({ body: String(formData.get("body") ?? "") });
  if (!parsed.success) return { error: "Write a message before sending." };
  const db = getDb();
  const conversation = db
    .prepare("SELECT id FROM conversations WHERE id = ? AND user_id = ?")
    .get(conversationId, user.id) as { id: number } | undefined;
  if (!conversation) return { error: "That conversation was not found." };

  db.prepare("INSERT INTO messages (conversation_id, sender_id, body) VALUES (?, ?, ?)").run(
    conversation.id,
    user.id,
    parsed.data.body
  );
  db.prepare("UPDATE conversations SET last_message_at = datetime('now'), status = 'open' WHERE id = ?").run(conversation.id);
  await notifyAdmins({
    title: "Customer replied",
    body: `${user.name}: ${parsed.data.body.slice(0, 140)}`,
    link: `/admin/messages/${conversation.id}`,
    type: "message",
  });
  revalidatePath(`/account/messages/${conversation.id}`);
  return { success: "Message sent." };
}

export async function markConversationRead(conversationId: number) {
  const user = await getCurrentUser();
  if (!user) return;
  getDb()
    .prepare(
      `UPDATE messages SET read_at = datetime('now')
       WHERE conversation_id = ? AND sender_id != ? AND read_at IS NULL`
    )
    .run(conversationId, user.id);
}
