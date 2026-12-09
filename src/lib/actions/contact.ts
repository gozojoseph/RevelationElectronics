"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { notifyAdmins } from "@/lib/notify";
import { contactSchema, fieldErrors, formObject } from "@/lib/validation";
import { rateLimit } from "@/lib/rate-limit";
import type { ActionState } from "@/lib/action-state";

export async function submitContactAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = contactSchema.safeParse(formObject(formData));
  if (!parsed.success) return { error: fieldErrors(parsed.error) };
  const data = parsed.data;
  if (!rateLimit(`contact:${data.email}`, 3, 60 * 60 * 1000)) {
    return { error: "You have sent a few messages already. Please wait an hour or call us." };
  }
  getDb()
    .prepare("INSERT INTO contact_submissions (name, email, phone, subject, message) VALUES (?, ?, ?, ?, ?)")
    .run(data.name, data.email, data.phone || null, data.subject || null, data.message);
  await notifyAdmins({
    title: "New contact message",
    body: `${data.name} sent a message: ${data.message.slice(0, 120)}`,
    link: "/admin/contact",
    type: "contact",
  });
  revalidatePath("/admin/contact");
  return { success: "Thank you. Your message was sent and our team will reply soon." };
}
