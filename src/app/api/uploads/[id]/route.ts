import fs from "node:fs";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { storedUploadPath } from "@/lib/upload";

export const runtime = "nodejs";

/** Private booking attachments. Only the booking owner or an administrator can read them. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { id } = await params;
  const attachmentId = Number(id);
  if (!Number.isInteger(attachmentId)) return new Response("Not found", { status: 404 });

  const row = getDb()
    .prepare(
      `SELECT a.stored_name, a.mime, b.user_id AS owner
       FROM booking_attachments a JOIN service_bookings b ON b.id = a.booking_id
       WHERE a.id = ?`
    )
    .get(attachmentId) as { stored_name: string; mime: string; owner: number } | undefined;

  if (!row) return new Response("Not found", { status: 404 });
  if (row.owner !== user.id && user.role !== "admin") return new Response("Forbidden", { status: 403 });

  const file = storedUploadPath(row.stored_name);
  if (!fs.existsSync(file)) return new Response("Not found", { status: 404 });
  const data = fs.readFileSync(file);
  return new Response(data as unknown as BodyInit, {
    headers: {
      "Content-Type": row.mime,
      "Cache-Control": "private, no-store",
      "Content-Disposition": "inline",
    },
  });
}
