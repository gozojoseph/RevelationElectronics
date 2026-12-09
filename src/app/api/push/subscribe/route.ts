import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

type Body = {
  subscription?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
  endpoint?: string;
};

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not logged in" }, { status: 401 });
  if (!rateLimit(`push:${user.id}`, 20, 60 * 60 * 1000)) {
    return Response.json({ error: "Too many requests" }, { status: 429 });
  }

  const body = (await request.json().catch(() => ({}))) as Body;
  const endpoint = body.subscription?.endpoint;
  const p256dh = body.subscription?.keys?.p256dh;
  const auth = body.subscription?.keys?.auth;
  if (!endpoint || !p256dh || !auth || endpoint.length > 1000) {
    return Response.json({ error: "Invalid subscription" }, { status: 400 });
  }
  if (!endpoint.startsWith("https://")) {
    return Response.json({ error: "Invalid endpoint" }, { status: 400 });
  }

  getDb()
    .prepare(
      `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth) VALUES (?, ?, ?, ?)
       ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`
    )
    .run(user.id, endpoint, p256dh, auth);
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not logged in" }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as Body;
  if (body.endpoint) {
    getDb()
      .prepare("DELETE FROM push_subscriptions WHERE endpoint = ? AND user_id = ?")
      .run(body.endpoint, user.id);
  }
  return Response.json({ ok: true });
}
