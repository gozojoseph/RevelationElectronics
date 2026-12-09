import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

const BASE = "https://api.paystack.co";

export function paystackConfigured(): boolean {
  return Boolean(process.env.PAYSTACK_SECRET_KEY && process.env.PAYSTACK_SECRET_KEY.trim());
}

function secret(): string {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) throw new Error("PAYSTACK_SECRET_KEY is not configured");
  return key;
}

function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
}

export type PaystackInit = {
  authorization_url: string;
  access_code: string;
  reference: string;
};

export async function initializeTransaction(input: {
  email: string;
  amountPesewas: number;
  reference: string;
  metadata?: Record<string, unknown>;
}): Promise<PaystackInit> {
  const res = await fetch(`${BASE}/transaction/initialize`, {
    method: "POST",
    headers: { Authorization: `Bearer ${secret()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: input.email,
      amount: input.amountPesewas,
      currency: "GHS",
      reference: input.reference,
      callback_url: `${siteUrl()}/payment/callback`,
      channels: ["card", "mobile_money", "bank", "ussd"],
      metadata: input.metadata ?? {},
    }),
    cache: "no-store",
  });
  const json = (await res.json()) as {
    status: boolean;
    message: string;
    data?: { authorization_url: string; access_code: string; reference: string };
  };
  if (!res.ok || !json.status || !json.data) {
    throw new Error(json.message || "Paystack could not start the transaction");
  }
  return json.data;
}

export type PaystackVerification = {
  status: boolean;
  reference: string;
  amount: number;
  currency: string;
  channel?: string;
  gatewayResponse?: string;
  paidAt?: string;
  metadata?: Record<string, unknown>;
};

export async function verifyTransaction(reference: string): Promise<PaystackVerification> {
  const res = await fetch(`${BASE}/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${secret()}` },
    cache: "no-store",
  });
  const json = (await res.json()) as {
    status: boolean;
    message?: string;
    data?: {
      status: string;
      reference: string;
      amount: number;
      currency: string;
      channel?: string;
      gateway_response?: string;
      paid_at?: string;
      metadata?: Record<string, unknown>;
    };
  };
  if (!json.data) throw new Error(json.message || "Paystack verification failed");
  return {
    status: json.data.status === "success",
    reference: json.data.reference,
    amount: json.data.amount,
    currency: json.data.currency,
    channel: json.data.channel,
    gatewayResponse: json.data.gateway_response,
    paidAt: json.data.paid_at,
    metadata: json.data.metadata,
  };
}

/** Paystack signs webhooks with HMAC SHA512 of the raw request body, using the secret key. */
export function verifyWebhookSignature(rawBody: string, signature: string | null): boolean {
  if (!signature) return false;
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) return false;
  const expected = createHmac("sha512", key).update(rawBody, "utf8").digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
