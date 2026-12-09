"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function markNotificationReadAction(formData: FormData) {
  const user = await requireUser("/account/notifications");
  const id = Number(formData.get("id"));
  if (Number.isInteger(id)) {
    getDb()
      .prepare("UPDATE notifications SET read_at = datetime('now') WHERE id = ? AND user_id = ?")
      .run(id, user.id);
  }
  revalidatePath("/account/notifications");
  const link = String(formData.get("link") ?? "");
  redirect(link.startsWith("/") ? link : "/account/notifications");
}

export async function markAllNotificationsReadAction() {
  const user = await requireUser("/account/notifications");
  getDb()
    .prepare("UPDATE notifications SET read_at = datetime('now') WHERE user_id = ? AND read_at IS NULL")
    .run(user.id);
  revalidatePath("/account/notifications");
  redirect("/account/notifications");
}
