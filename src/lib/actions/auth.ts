"use server";

import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { randomBytes } from "node:crypto";
import { getDb } from "@/lib/db";
import {
  audit,
  createSession,
  destroySession,
  getCurrentUser,
  hashPassword,
  verifyPassword,
} from "@/lib/auth";
import { notifyAdmins, notifyUser } from "@/lib/notify";
import { rateLimit } from "@/lib/rate-limit";
import { fieldErrors, formObject, loginSchema, registerSchema } from "@/lib/validation";
import type { ActionState } from "@/lib/action-state";

function safeNext(value: FormDataEntryValue | null): string | null {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return null;
  return value;
}

export async function registerAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = registerSchema.safeParse(formObject(formData));
  if (!parsed.success) return { error: fieldErrors(parsed.error) };
  const { name, email, phone, password } = parsed.data;

  if (!rateLimit(`register:${email}`, 5, 15 * 60 * 1000)) {
    return { error: "Too many attempts. Please wait a few minutes and try again." };
  }

  const db = getDb();
  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email) as { id: number } | undefined;
  if (existing) return { error: "An account with this email already exists. Please log in instead." };

  const info = db
    .prepare("INSERT INTO users (email, password_hash, name, phone, role) VALUES (?, ?, ?, ?, 'customer')")
    .run(email, hashPassword(password), name, phone);
  const userId = Number(info.lastInsertRowid);

  const headerList = await headers();
  await createSession(userId, headerList.get("user-agent"));
  audit(userId, "account.register", "user", userId);
  await notifyUser(userId, {
    title: "Welcome to Revelation Electricals",
    body: "Your account is ready. Book a service or browse the shop from your dashboard.",
    link: "/account",
    type: "account",
  });
  await notifyAdmins({
    title: "New customer registered",
    body: `${name} (${email}) created an account.`,
    link: `/admin/customers/${userId}`,
    type: "customer",
  });

  redirect(safeNext(formData.get("next")) ?? "/account");
}

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse(formObject(formData));
  if (!parsed.success) return { error: fieldErrors(parsed.error) };
  const { email, password } = parsed.data;
  if (!rateLimit(`login:${email}`, 8, 10 * 60 * 1000)) {
    return { error: "Too many login attempts. Please wait a few minutes and try again." };
  }
  const db = getDb();
  const user = db
    .prepare("SELECT id, email, password_hash, role FROM users WHERE email = ? AND deleted_at IS NULL")
    .get(email) as { id: number; email: string; password_hash: string; role: "customer" | "admin" } | undefined;

  // Always run a hash comparison so response time does not reveal whether the email exists.
  const valid = user ? verifyPassword(password, user.password_hash) : verifyPassword(password, hashPassword("dummy-value"));
  if (!user || !valid) return { error: "Email or password is not correct." };

  const headerList = await headers();
  await createSession(user.id, headerList.get("user-agent"));
  audit(user.id, "account.login", "user", user.id);

  const next = safeNext(formData.get("next"));
  redirect(next ?? (user.role === "admin" ? "/admin" : "/account"));
}

export async function logoutAction() {
  const user = await getCurrentUser();
  await destroySession();
  if (user) audit(user.id, "account.logout", "user", user.id);
  redirect("/");
}

export async function forgotPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email || !email.includes("@")) return { error: "Enter the email address on your account." };
  if (!rateLimit(`forgot:${email}`, 3, 15 * 60 * 1000)) {
    return { error: "Too many requests. Please wait a few minutes." };
  }
  const db = getDb();
  const user = db.prepare("SELECT id, email FROM users WHERE email = ? AND deleted_at IS NULL").get(email) as
    | { id: number; email: string }
    | undefined;

  if (user) {
    const token = randomBytes(32).toString("base64url");
    const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    db.prepare("INSERT INTO password_resets (id, user_id, expires_at) VALUES (?, ?, ?)").run(token, user.id, expires);
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
    const link = `${siteUrl}/reset-password?token=${token}`;
    if (process.env.RESEND_API_KEY && process.env.EMAIL_FROM) {
      try {
        await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: process.env.EMAIL_FROM,
            to: [user.email],
            subject: "Reset your Revelation Electricals password",
            text: `Use this link within one hour to reset your password:\n\n${link}`,
          }),
        });
      } catch {
        /* Email delivery is best effort. */
      }
    } else {
      console.info(`[password reset] Email is not configured. Reset link for ${email}: ${link}`);
    }
  }

  return {
    success:
      "If that email is registered, we sent a reset link. Check your inbox and spam folder. The link expires in one hour.",
  };
}

export async function resetPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (!token) return { error: "This reset link is not valid. Request a new one." };
  if (password.length < 8) return { error: "Use a password of at least 8 characters." };
  if (password !== confirm) return { error: "The two passwords do not match." };

  const db = getDb();
  const row = db
    .prepare("SELECT id, user_id, expires_at, used_at FROM password_resets WHERE id = ?")
    .get(token) as { id: string; user_id: number; expires_at: string; used_at: string | null } | undefined;
  if (!row || row.used_at || row.expires_at < new Date().toISOString()) {
    return { error: "This reset link has expired. Please request a new one." };
  }

  db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(
    hashPassword(password),
    row.user_id
  );
  db.prepare("UPDATE password_resets SET used_at = datetime('now') WHERE id = ?").run(token);
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(row.user_id);
  audit(row.user_id, "account.password_reset", "user", row.user_id);

  redirect("/login?reset=1");
}

export async function changePasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please log in again." };
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (next.length < 8) return { error: "Use a password of at least 8 characters." };
  if (next !== confirm) return { error: "The two new passwords do not match." };

  const db = getDb();
  const row = db.prepare("SELECT password_hash FROM users WHERE id = ?").get(user.id) as { password_hash: string };
  if (!verifyPassword(current, row.password_hash)) return { error: "Your current password is not correct." };
  db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(hashPassword(next), user.id);
  audit(user.id, "account.password_change", "user", user.id);
  return { success: "Your password has been changed." };
}

export async function updateProfileAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please log in again." };
  const name = String(formData.get("name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  if (name.length < 2) return { error: "Enter your full name." };
  if (phone && phone.length < 9) return { error: "Enter a valid phone number." };
  getDb().prepare("UPDATE users SET name = ?, phone = ?, updated_at = datetime('now') WHERE id = ?").run(name, phone, user.id);
  audit(user.id, "account.profile_update", "user", user.id);
  return { success: "Your profile has been saved." };
}

export async function markNotificationsReadAction() {
  const user = await getCurrentUser();
  if (!user) return;
  const jar = await cookies();
  void jar;
  getDb()
    .prepare("UPDATE notifications SET read_at = datetime('now') WHERE user_id = ? AND read_at IS NULL")
    .run(user.id);
  redirect("/account/notifications");
}
