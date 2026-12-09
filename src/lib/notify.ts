import "server-only";
import { getDb } from "./db";

type NotificationInput = {
  title: string;
  body?: string;
  link?: string;
  type?: string;
};

export async function notifyUser(userId: number, input: NotificationInput) {
  getDb()
    .prepare("INSERT INTO notifications (user_id, title, body, link, type) VALUES (?, ?, ?, ?, ?)")
    .run(userId, input.title, input.body ?? null, input.link ?? null, input.type ?? "general");
  await sendPushToUser(userId, input);
  await sendEmailToUser(userId, input);
}

export async function notifyAdmins(input: NotificationInput) {
  const admins = getDb().prepare("SELECT id FROM users WHERE role = 'admin' AND deleted_at IS NULL").all() as Array<{
    id: number;
  }>;
  for (const admin of admins) await notifyUser(admin.id, input);
}

async function sendEmailToUser(userId: number, input: NotificationInput) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) return;
  const user = getDb().prepare("SELECT email FROM users WHERE id = ?").get(userId) as
    | { email: string }
    | undefined;
  if (!user?.email) return;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "";
  const link = input.link ? `${siteUrl}${input.link}` : siteUrl;
  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [user.email],
        subject: input.title,
        text: `${input.body ?? ""}\n\n${link}`,
      }),
    });
  } catch {
    // Email is best effort. The in-app notification is always stored.
  }
}

async function sendPushToUser(userId: number, input: NotificationInput) {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return;
  const subs = getDb()
    .prepare("SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?")
    .all(userId) as Array<{ id: number; endpoint: string; p256dh: string; auth: string }>;
  if (subs.length === 0) return;

  let webpush: typeof import("web-push");
  try {
    webpush = (await import("web-push")).default;
  } catch {
    return;
  }
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@example.com", publicKey, privateKey);
  const payload = JSON.stringify({
    title: input.title,
    body: input.body ?? "",
    url: input.link ?? "/account",
  });
  for (const sub of subs) {
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        payload
      );
      getDb().prepare("UPDATE push_subscriptions SET last_used_at = datetime('now') WHERE id = ?").run(sub.id);
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) {
        getDb().prepare("DELETE FROM push_subscriptions WHERE id = ?").run(sub.id);
      }
    }
  }
}
