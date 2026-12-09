"use client";

import { useActionState, useMemo, useState } from "react";
import type { ActionState } from "@/lib/action-state";
import { Alert, Field, inputClass } from "./ui";
import { Icon } from "./icons";

type Availability = { weekday: number; open_time: string; close_time: string; slot_minutes: number; active: number };

export type BookingFormProps = {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  service: {
    id: number;
    name: string;
    price_pesewas: number;
    pricing_type: string;
    allow_online_payment: boolean;
    allow_pay_after: boolean;
  };
  availability: Availability[];
  booked: Array<{ date: string; time: string }>;
  user: { name: string; phone: string | null; email: string };
  onlinePaymentsEnabled: boolean;
};

function minutes(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + (m || 0);
}

function human(time: string) {
  const [h, m] = time.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")}${suffix}`;
}

export function BookingForm({ action, service, availability, booked, user, onlinePaymentsEnabled }: BookingFormProps) {
  const [state, formAction, pending] = useActionState(action, null);
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState("");
  const [payment, setPayment] = useState<"online" | "after">(
    service.allow_online_payment && onlinePaymentsEnabled && service.price_pesewas > 0 && service.pricing_type !== "quote"
      ? "online"
      : "after"
  );

  const bookedKeys = useMemo(() => new Set(booked.map((b) => `${b.date}|${b.time}`)), [booked]);

  const slots = useMemo(() => {
    if (!date) return [];
    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
    const day = availability.find((a) => a.weekday === weekday && a.active === 1);
    if (!day) return [];
    const step = Math.max(30, day.slot_minutes);
    const out: string[] = [];
    for (let m = minutes(day.open_time); m < minutes(day.close_time); m += step) {
      const time = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
      if (!bookedKeys.has(`${date}|${time}`)) out.push(time);
    }
    return out;
  }, [date, availability, bookedKeys]);

  const onlineAvailable =
    service.allow_online_payment && onlinePaymentsEnabled && service.price_pesewas > 0 && service.pricing_type !== "quote";

  return (
    <form action={formAction} className="space-y-5" encType="multipart/form-data">
      <input type="hidden" name="serviceId" value={service.id} />
      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" htmlFor="name">
          <input id="name" name="name" defaultValue={user.name} required className={inputClass} autoComplete="name" />
        </Field>
        <Field label="Phone number" htmlFor="phone">
          <input id="phone" name="phone" type="tel" defaultValue={user.phone ?? ""} required className={inputClass} autoComplete="tel" />
        </Field>
      </div>

      <Field label="Email address" htmlFor="email" hint="We send your booking confirmation here.">
        <input id="email" name="email" type="email" defaultValue={user.email} className={inputClass} autoComplete="email" />
      </Field>

      <Field label="Service address" htmlFor="address" hint="House number, street, area and the nearest landmark.">
        <textarea id="address" name="address" rows={3} required className={inputClass} placeholder="e.g. 12 Palm Street, East Legon, near the school" />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Preferred date" htmlFor="date">
          <input
            id="date"
            name="date"
            type="date"
            min={today}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
            className={inputClass}
          />
        </Field>
        <Field label="Preferred time" htmlFor="time" hint={date && slots.length === 0 ? "No open slots on this day. Try another date." : undefined}>
          <select id="time" name="time" required className={inputClass} disabled={!date || slots.length === 0}>
            <option value="">{date ? (slots.length ? "Choose a time" : "No slots available") : "Choose a date first"}</option>
            {slots.map((slot) => (
              <option key={slot} value={slot}>{human(slot)}</option>
            ))}
          </select>
        </Field>
      </div>

      <Field label="Describe the electrical problem" htmlFor="notes" hint="Tell us what is happening, how long it has been going on, and anything you already tried.">
        <textarea id="notes" name="notes" rows={4} className={inputClass} />
      </Field>

      <Field
        label="Photos (optional)"
        htmlFor="photos"
        hint="Up to 4 images, 5MB each. JPG, PNG, WEBP or GIF. Photos help us prepare."
      >
        <input id="photos" name="photos" type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple className={inputClass} />
      </Field>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-navy-800">How would you like to pay?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label
            className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 ${
              payment === "online" ? "border-electric-500 bg-electric-50" : "border-navy-200 bg-white"
            } ${!onlineAvailable ? "cursor-not-allowed opacity-50" : ""}`}
          >
            <input
              type="radio"
              name="payment"
              value="online"
              checked={payment === "online"}
              disabled={!onlineAvailable}
              onChange={() => setPayment("online")}
              className="mt-1"
            />
            <span>
              <span className="block text-sm font-semibold text-navy-900">Pay online</span>
              <span className="mt-0.5 block text-xs text-navy-600">
                Mobile Money or card through Paystack. Your booking is marked paid after we verify the payment.
              </span>
            </span>
          </label>
          <label
            className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 ${
              payment === "after" ? "border-electric-500 bg-electric-50" : "border-navy-200 bg-white"
            } ${!service.allow_pay_after ? "cursor-not-allowed opacity-50" : ""}`}
          >
            <input
              type="radio"
              name="payment"
              value="after"
              checked={payment === "after"}
              disabled={!service.allow_pay_after}
              onChange={() => setPayment("after")}
              className="mt-1"
            />
            <span>
              <span className="block text-sm font-semibold text-navy-900">Pay after service</span>
              <span className="mt-0.5 block text-xs text-navy-600">
                We confirm the booking, complete the work, then send you the amount to pay.
              </span>
            </span>
          </label>
        </div>
        {!onlineAvailable ? (
          <p className="mt-2 text-xs text-navy-500">
            Online payment is not available for this service. Choose pay after service and we will confirm the price.
          </p>
        ) : null}
      </fieldset>

      <button type="submit" disabled={pending} className="w-full rounded-lg bg-electric-600 px-4 py-3 text-sm font-bold text-white hover:bg-electric-700 disabled:opacity-60">
        {pending ? "Submitting booking…" : "Confirm booking"}
      </button>
      <p className="flex items-center justify-center gap-1.5 text-xs text-navy-500">
        <Icon name="shield" className="h-3.5 w-3.5" />
        Your details are used only to manage this booking.
      </p>
    </form>
  );
}
