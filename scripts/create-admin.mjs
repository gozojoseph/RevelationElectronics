/**
 * Create (or promote) an administrator account.
 *
 * Usage:
 *   node scripts/create-admin.mjs <email> <password> [name]
 *
 * The password is stored with the same scrypt format that the app uses,
 * so you can sign in at /login right after you run this script.
 */
import { randomBytes, scryptSync } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

const [emailArg, password, nameArg] = process.argv.slice(2);
if (!emailArg || !password) {
  console.error("Usage: node scripts/create-admin.mjs <email> <password> [name]");
  process.exit(1);
}
if (password.length < 10) {
  console.error("The password must have at least 10 characters.");
  process.exit(1);
}

const email = emailArg.trim().toLowerCase();
const name = (nameArg || "Administrator").trim();
const salt = randomBytes(16).toString("hex");
const hash = `scrypt$${salt}$${scryptSync(password, salt, 64).toString("hex")}`;

const db = new DatabaseSync(process.env.DATABASE_PATH || "data/app.db");
const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);

if (existing) {
  db.prepare(
    "UPDATE users SET password_hash = ?, name = ?, role = 'admin', deleted_at = NULL, updated_at = datetime('now') WHERE id = ?"
  ).run(hash, name, existing.id);
  console.log(`Updated ${email} to an administrator (user id ${existing.id}).`);
} else {
  const info = db
    .prepare("INSERT INTO users (email, password_hash, name, role) VALUES (?, ?, ?, 'admin')")
    .run(email, hash, name);
  console.log(`Created administrator ${email} (user id ${info.lastInsertRowid}).`);
}
db.close();
