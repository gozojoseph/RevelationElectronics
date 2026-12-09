/**
 * HTTP smoke test for the running server.
 * Creates one test customer and one test admin session, checks access control,
 * then removes all test rows it created.
 */
import { DatabaseSync } from "node:sqlite";
import { createHash, randomBytes, scryptSync } from "node:crypto";
import path from "node:path";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3100";
const db = new DatabaseSync(path.join(process.cwd(), "data", "app.db"));

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  return `scrypt$${salt}$${scryptSync(password, salt, 64).toString("hex")}`;
}

function makeSession(userId, token) {
  const id = createHash("sha256").update(token).digest("hex");
  const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  db.prepare("INSERT OR REPLACE INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)").run(id, userId, expires);
  return token;
}

const stamp = Date.now();
const customerEmail = `smoke-customer-${stamp}@example.test`;
const adminEmail = `smoke-admin-${stamp}@example.test`;

const customerId = Number(
  db
    .prepare("INSERT INTO users (email, password_hash, name, phone, role) VALUES (?, ?, 'Smoke Customer', '0240000000', 'customer')")
    .run(customerEmail, hashPassword("test-password-123")).lastInsertRowid
);
const adminId = Number(
  db
    .prepare("INSERT INTO users (email, password_hash, name, role) VALUES (?, ?, 'Smoke Admin', 'admin')")
    .run(adminEmail, hashPassword("test-password-123")).lastInsertRowid
);

const customerToken = makeSession(customerId, `smoke-customer-${stamp}`);
const adminToken = makeSession(adminId, `smoke-admin-${stamp}`);

const service = db.prepare("SELECT id, slug, name FROM services WHERE active = 1 LIMIT 1").get();
const product = db.prepare("SELECT id, slug, name FROM products WHERE active = 1 LIMIT 1").get();

const bookingRef = `SMOKE-${stamp}`;
const bookingId = Number(
  db
    .prepare(
      `INSERT INTO service_bookings (reference, user_id, service_id, customer_name, customer_phone, address, preferred_date, preferred_time, payment_preference)
       VALUES (?, ?, ?, 'Smoke Customer', '0240000000', '12 Test Street, Accra', date('now','+2 day'), '10:00', 'after')`
    )
    .run(bookingRef, customerId, service.id).lastInsertRowid
);
const conversationId = Number(
  db.prepare("INSERT INTO conversations (user_id, subject) VALUES (?, 'Smoke conversation')").run(customerId).lastInsertRowid
);
db.prepare("INSERT INTO messages (conversation_id, sender_id, body) VALUES (?, ?, 'Hello from the smoke test')").run(
  conversationId,
  customerId
);

const results = [];
async function check(name, path, opts = {}) {
  try {
    const res = await fetch(`${BASE}${path}`, { redirect: "manual", ...opts });
    const body = res.status === 200 ? await res.text() : "";
    results.push({ name, status: res.status, location: res.headers.get("location") || "", body });
  } catch (error) {
    results.push({ name, status: 0, location: "", body: "", error: String(error) });
  }
}

const asCustomer = { headers: { cookie: `rev_session=${customerToken}` } };
const asAdmin = { headers: { cookie: `rev_session=${adminToken}` } };

await check("home", "/");
await check("shop", "/shop");
await check("service detail", `/services/${service.slug}`);
await check("product detail", `/shop/${product.slug}`);
await check("reviews", "/reviews");
await check("contact", "/contact");
await check("about", "/about");
await check("install", "/install");
await check("account anonymous redirect", "/account");
await check("admin anonymous redirect", "/admin");
await check("account as customer", "/account", asCustomer);
await check("bookings as customer", "/account/bookings", asCustomer);
await check("booking detail as customer", `/account/bookings/${bookingRef}`, asCustomer);
await check("messages as customer", `/account/messages/${conversationId}`, asCustomer);
await check("notifications as customer", "/account/notifications", asCustomer);
await check("payments as customer", "/account/payments", asCustomer);
await check("cart as customer", "/cart", asCustomer);
await check("admin as customer blocked", "/admin", asCustomer);
await check("admin bookings as customer blocked", "/admin/bookings", asCustomer);
await check("admin overview as admin", "/admin", asAdmin);
await check("admin bookings as admin", "/admin/bookings", asAdmin);
await check("admin booking detail as admin", `/admin/bookings/${bookingId}`, asAdmin);
await check("admin orders as admin", "/admin/orders", asAdmin);
await check("admin products as admin", "/admin/products", asAdmin);
await check("admin content as admin", "/admin/content", asAdmin);
await check("admin customers as admin", "/admin/customers", asAdmin);
await check("admin payments as admin", "/admin/payments", asAdmin);
await check("admin reviews as admin", "/admin/reviews", asAdmin);
await check("admin messages as admin", "/admin/messages", asAdmin);
await check("admin contact as admin", "/admin/contact", asAdmin);
await check("private upload anonymous", "/api/uploads/1");
await check("push subscribe anonymous", "/api/push/subscribe", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ subscription: { endpoint: "https://example.test/x", keys: { p256dh: "a", auth: "b" } } }),
});
await check("webhook bad signature", "/api/paystack/webhook", {
  method: "POST",
  headers: { "content-type": "application/json", "x-paystack-signature": "deadbeef" },
  body: JSON.stringify({ event: "charge.success", data: { reference: "x" } }),
});
await check("payment callback without keys", "/payment/callback?reference=SMOKE");

let failures = 0;
for (const r of results) {
  const expected =
    r.name === "account anonymous redirect" || r.name === "admin anonymous redirect"
      ? [302, 303, 307, 308].includes(r.status)
      : r.name === "admin as customer blocked"
        ? [302, 303, 307, 308].includes(r.status)
        : r.name === "admin bookings as customer blocked"
          ? [302, 303, 307, 308].includes(r.status)
          : r.name === "private upload anonymous" || r.name === "push subscribe anonymous"
            ? r.status === 401
            : r.name === "webhook bad signature"
              ? r.status === 401
              : r.status === 200;
  if (!expected) failures += 1;
  console.log(`${expected ? "PASS" : "FAIL"} ${r.name} → ${r.status}${r.location ? ` (${r.location})` : ""}`);
}

const hero = results.find((r) => r.name === "home");
console.log(
  `home contains hero headline: ${hero.body.includes("Powering Your World") ? "yes" : "no"}; contains product: ${
    hero.body.includes(product.name) ? "yes" : "no"
  }`
);
const adminPage = results.find((r) => r.name === "admin overview as admin");
console.log(`admin page shows revenue cards: ${adminPage.body.includes("Service revenue") ? "yes" : "no"}`);

// Clean up everything created by this test.
db.prepare("DELETE FROM service_bookings WHERE id = ?").run(bookingId);
db.prepare("DELETE FROM conversations WHERE id = ?").run(conversationId);
db.prepare("DELETE FROM sessions WHERE user_id IN (?, ?)").run(customerId, adminId);
db.prepare("DELETE FROM notifications WHERE user_id IN (?, ?)").run(customerId, adminId);
db.prepare("DELETE FROM users WHERE id IN (?, ?)").run(customerId, adminId);
db.close();

console.log(`\n${results.length - failures}/${results.length} checks passed`);
process.exit(failures === 0 ? 0 : 1);
