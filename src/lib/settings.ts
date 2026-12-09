import { cache } from "react";
import { getDb } from "./db";

export type SettingsMap = Record<string, string>;

export const getSettings = cache((): SettingsMap => {
  const rows = getDb().prepare("SELECT key, value FROM site_settings").all() as Array<{
    key: string;
    value: string;
  }>;
  const map: SettingsMap = {};
  for (const row of rows) map[row.key] = row.value;
  return map;
});

export function getSetting(key: string, fallback = ""): string {
  return getSettings()[key] ?? fallback;
}

export function isEnabled(key: string, fallback = true): boolean {
  const value = getSettings()[key];
  if (value === undefined) return fallback;
  return value === "1" || value === "true";
}

export function saveSettings(values: Record<string, string>) {
  const db = getDb();
  const stmt = db.prepare(
    "INSERT INTO site_settings (key, value, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')"
  );
  const tx = db.transaction(() => {
    for (const [key, value] of Object.entries(values)) {
      stmt.run(key, value ?? "");
    }
  });
  tx();
}

export function businessName(): string {
  return getSetting("business_name") || "Revelation Electricals";
}

export function businessMotto(): string {
  return getSetting("motto");
}

export function contactDetails() {
  const s = getSettings();
  return {
    email: s.contact_email || "",
    phone: s.contact_phone || "",
    whatsapp: s.whatsapp_number || "",
    address: s.address || "",
    hours: s.operating_hours || "",
    map: s.map_embed_url || "",
    facebook: s.facebook_url || "",
    instagram: s.instagram_url || "",
  };
}

/** True when the business has not yet filled in the public contact block. */
export function contactIncomplete(): boolean {
  const c = contactDetails();
  return !c.phone && !c.email && !c.address;
}

export function whatsappLink(number: string, text?: string): string {
  const digits = number.replace(/[^0-9]/g, "");
  const base = `https://wa.me/${digits}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

export function appointmentAvailability() {
  return getDb()
    .prepare("SELECT * FROM appointment_availability ORDER BY weekday")
    .all() as Array<{
    id: number;
    weekday: number;
    open_time: string;
    close_time: string;
    slot_minutes: number;
    active: number;
  }>;
}

export function deliveryLocations() {
  return getDb()
    .prepare("SELECT * FROM delivery_locations WHERE active = 1 ORDER BY sort_order, id")
    .all() as Array<{ id: number; name: string; fee_pesewas: number; active: number; sort_order: number }>;
}

export function collectionLocations() {
  return getDb()
    .prepare("SELECT * FROM collection_locations WHERE active = 1 ORDER BY id")
    .all() as Array<{ id: number; name: string; address: string; active: number }>;
}

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
