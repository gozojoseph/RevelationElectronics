import { createHmac } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

const BASE = "http://127.0.0.1:3101";
const KEY = "sk_test_local_smoke";
const payload = JSON.stringify({
  event: "charge.success",
  data: { reference: "SMOKE-WEBHOOK-1", status: "success", amount: 1000, currency: "GHS" },
});
const goodSignature = createHmac("sha512", KEY).update(payload).digest("hex");

async function post(body, signature) {
  const res = await fetch(`${BASE}/api/paystack/webhook`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-paystack-signature": signature },
    body,
  });
  return { status: res.status, json: await res.text() };
}

const bad = await post(payload, "deadbeef");
console.log(`bad signature → ${bad.status} (expected 401)`);
const first = await post(payload, goodSignature);
console.log(`valid signature → ${first.status} ${first.json} (expected 200, status ok)`);
const second = await post(payload, goodSignature);
console.log(`duplicate delivery → ${second.status} ${second.json} (expected duplicate)`);

const db = new DatabaseSync("data/app.db");
const rows = db.prepare("SELECT event_id FROM payment_events WHERE reference = ?").all("SMOKE-WEBHOOK-1");
console.log(`stored events for this reference: ${rows.length} (expected 1)`);
db.prepare("DELETE FROM payment_events WHERE reference = ?").run("SMOKE-WEBHOOK-1");
