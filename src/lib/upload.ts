import "server-only";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getDb } from "./db";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export function uploadDir(): string {
  const dir = process.env.UPLOAD_DIR?.trim() || path.join(process.cwd(), "data", "uploads");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function storedUploadPath(storedName: string): string {
  return path.join(uploadDir(), path.basename(storedName));
}

/** Saves booking photos to private storage. Files are never served from the public folder. */
export async function saveBookingFiles(bookingId: number, files: File[]) {
  const db = getDb();
  for (const file of files.slice(0, 4)) {
    if (!file || file.size === 0) continue;
    if (file.size > MAX_UPLOAD_BYTES) continue;
    if (!ALLOWED.has(file.type)) continue;
    const buffer = Buffer.from(await file.arrayBuffer());
    const ext = file.type === "image/png" ? ".png" : file.type === "image/webp" ? ".webp" : file.type === "image/gif" ? ".gif" : ".jpg";
    const storedName = `${randomBytes(16).toString("hex")}${ext}`;
    fs.writeFileSync(storedUploadPath(storedName), buffer, { mode: 0o600 });
    db.prepare(
      "INSERT INTO booking_attachments (booking_id, filename, stored_name, mime, size) VALUES (?, ?, ?, ?, ?)"
    ).run(bookingId, file.name.slice(0, 120), storedName, file.type, file.size);
  }
}
