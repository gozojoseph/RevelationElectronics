export const CURRENCY = "GHS";
export const CURRENCY_SYMBOL = "GH₵";

/** Money is stored as integer pesewas (1 GHS = 100 pesewas). */
export function toPesewas(amount: number | string): number {
  const n = typeof amount === "string" ? Number(amount.replace(/[^0-9.]/g, "")) : amount;
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 100);
}

export function fromPesewas(pesewas: number): number {
  return Math.round(pesewas) / 100;
}

export function formatMoney(pesewas: number): string {
  const value = (Math.round(pesewas) / 100).toLocaleString("en-GH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${CURRENCY_SYMBOL}${value}`;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value.includes("T") ? value : value.replace(" ", "T") + "Z");
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value.includes("T") ? value : value.replace(" ", "T") + "Z");
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function priceLabel(pesewas: number, pricingType: string): string {
  if (pricingType === "quote") return "Request a quote";
  const amount = formatMoney(pesewas);
  return pricingType === "from" ? `From ${amount}` : amount;
}

export function productPriceCents(p: { price_pesewas: number; discount_pesewas: number }): number {
  return p.discount_pesewas > 0 && p.discount_pesewas < p.price_pesewas ? p.discount_pesewas : p.price_pesewas;
}
