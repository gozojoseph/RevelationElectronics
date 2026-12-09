"use server";

import { redirect } from "next/navigation";
import { getDb, nextReference } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { bookingSchema, fieldErrors, formObject } from "@/lib/validation";
import { notifyAdmins, notifyUser } from "@/lib/notify";
import { saveBookingFiles } from "@/lib/upload";
import { initializeTransaction, paystackConfigured } from "@/lib/paystack";
import { formatMoney } from "@/lib/money";
import { rateLimit } from "@/lib/rate-limit";
import type { ActionState } from "@/lib/action-state";

const BLOCKING_STATUSES = "('pending','confirmed','assigned','in_progress')";

function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + (m || 0);
}

export async function createBookingAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser("/services");
  if (!rateLimit(`booking:${user.id}`, 6, 60 * 60 * 1000)) {
    return { error: "You have sent several bookings. Please wait a while or message us." };
  }

  const parsed = bookingSchema.safeParse(formObject(formData));
  if (!parsed.success) return { error: fieldErrors(parsed.error) };
  const data = parsed.data;

  const db = getDb();
  const service = db
    .prepare("SELECT * FROM services WHERE id = ? AND active = 1 AND deleted_at IS NULL")
    .get(data.serviceId) as
    | {
        id: number;
        name: string;
        price_pesewas: number;
        pricing_type: string;
        allow_online_payment: number;
        allow_pay_after: number;
      }
    | undefined;
  if (!service) return { error: "This service is no longer available." };

  if (data.payment === "online" && service.allow_online_payment !== 1) {
    return { error: "Online payment is not available for this service. Choose pay after service." };
  }
  if (data.payment === "after" && service.allow_pay_after !== 1) {
    return { error: "This service must be paid online. Please choose online payment." };
  }
  if (data.payment === "online" && (service.pricing_type === "quote" || service.price_pesewas <= 0)) {
    return { error: "This service needs a quote first. Choose pay after service and we will contact you." };
  }
  if (data.payment === "online" && !paystackConfigured()) {
    return { error: "Online payment is not switched on yet. Please choose pay after service." };
  }

  const today = new Date().toISOString().slice(0, 10);
  const maxDate = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  if (data.date < today) return { error: "Choose today or a later date." };
  if (data.date > maxDate) return { error: "Bookings open up to 90 days ahead." };

  const weekday = new Date(`${data.date}T12:00:00Z`).getUTCDay();
  const availability = db
    .prepare("SELECT * FROM appointment_availability WHERE weekday = ? AND active = 1")
    .get(weekday) as { open_time: string; close_time: string; slot_minutes: number } | undefined;
  if (!availability) return { error: "We do not take appointments on that day. Please pick another date." };
  const start = timeToMinutes(availability.open_time);
  const end = timeToMinutes(availability.close_time);
  const requested = timeToMinutes(data.time);
  const step = Math.max(30, availability.slot_minutes);
  if (requested < start || requested >= end || (requested - start) % step !== 0) {
    return { error: "That time is not an available appointment slot." };
  }
  const clash = db
    .prepare(
      `SELECT id FROM service_bookings WHERE preferred_date = ? AND preferred_time = ?
       AND status IN ${BLOCKING_STATUSES} AND payment_status != 'failed'`
    )
    .get(data.date, data.time) as { id: number } | undefined;
  if (clash) return { error: "That slot is already taken. Please choose another time." };

  const reference = nextReference("BK");
  const info = db
    .prepare(
      `INSERT INTO service_bookings
        (reference, user_id, service_id, customer_name, customer_phone, customer_email, address, notes,
         preferred_date, preferred_time, payment_preference, status, payment_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'unpaid')`
    )
    .run(
      reference,
      user.id,
      service.id,
      data.name,
      data.phone,
      data.email || user.email,
      data.address,
      data.notes || null,
      data.date,
      data.time,
      data.payment
    );
  const bookingId = Number(info.lastInsertRowid);

  const photos = formData.getAll("photos").filter((f): f is File => f instanceof File);
  await saveBookingFiles(bookingId, photos);

  await notifyUser(user.id, {
    title: "Booking received",
    body: `We received booking ${reference} for ${service.name} on ${data.date} at ${data.time}. Our team will confirm it.`,
    link: `/account/bookings/${reference}`,
    type: "booking",
  });
  await notifyAdmins({
    title: "New service booking",
    body: `${user.name} booked ${service.name} for ${data.date} ${data.time}.`,
    link: "/admin/bookings",
    type: "booking",
  });

  if (data.payment === "online") {
    const paymentReference = nextReference("PAY");
    try {
      db.prepare(
        `INSERT INTO payments (reference, user_id, purpose, booking_id, amount_pesewas, currency, status)
         VALUES (?, ?, 'booking', ?, ?, 'GHS', 'pending')`
      ).run(paymentReference, user.id, bookingId, service.price_pesewas);
      db.prepare("UPDATE service_bookings SET payment_status = 'pending' WHERE id = ?").run(bookingId);
      const init = await initializeTransaction({
        email: data.email || user.email,
        amountPesewas: service.price_pesewas,
        reference: paymentReference,
        metadata: { bookingReference: reference, purpose: "booking" },
      });
      db.prepare("UPDATE payments SET authorization_url = ?, access_code = ? WHERE reference = ?").run(
        init.authorization_url,
        init.access_code,
        paymentReference
      );
      redirect(init.authorization_url);
    } catch (error) {
      if (error && typeof error === "object" && "digest" in error && String((error as { digest: string }).digest).startsWith("NEXT_REDIRECT")) {
        throw error;
      }
      db.prepare("UPDATE payments SET status = 'failed', gateway_response = ? WHERE reference = ?").run(
        error instanceof Error ? error.message : "Payment could not start",
        paymentReference
      );
      db.prepare("UPDATE service_bookings SET payment_status = 'failed' WHERE id = ?").run(bookingId);
      redirect(`/account/bookings/${reference}?payment=failed`);
    }
  }

  redirect(`/account/bookings/${reference}?new=1`);
}

export async function payBookingAction(formData: FormData) {
  const user = await requireUser("/account/bookings");
  const reference = String(formData.get("reference") ?? "");
  const db = getDb();
  const booking = db
    .prepare("SELECT * FROM service_bookings WHERE reference = ? AND user_id = ?")
    .get(reference, user.id) as
    | { id: number; reference: string; service_id: number; payment_status: string; status: string }
    | undefined;
  if (!booking) redirect("/account/bookings");
  if (booking.payment_status === "paid") redirect(`/account/bookings/${reference}`);

  if (!paystackConfigured()) redirect(`/account/bookings/${reference}?payment=unavailable`);

  const service = db.prepare("SELECT * FROM services WHERE id = ?").get(booking.service_id) as {
    name: string;
    price_pesewas: number;
    pricing_type: string;
  };
  const amount = booking.status === "completed"
    ? (db.prepare("SELECT final_amount_pesewas FROM service_bookings WHERE id = ?").get(booking.id) as { final_amount_pesewas: number | null }).final_amount_pesewas ?? service.price_pesewas
    : service.price_pesewas;
  if (amount <= 0) redirect(`/account/bookings/${reference}?payment=unavailable`);

  const paymentReference = nextReference("PAY");
  db.prepare(
    `INSERT INTO payments (reference, user_id, purpose, booking_id, amount_pesewas, currency, status)
     VALUES (?, ?, 'booking', ?, ?, 'GHS', 'pending')`
  ).run(paymentReference, user.id, booking.id, amount);
  db.prepare("UPDATE service_bookings SET payment_status = 'pending' WHERE id = ?").run(booking.id);

  try {
    const init = await initializeTransaction({
      email: user.email,
      amountPesewas: amount,
      reference: paymentReference,
      metadata: { bookingReference: reference, purpose: "booking", amount: formatMoney(amount) },
    });
    db.prepare("UPDATE payments SET authorization_url = ?, access_code = ? WHERE reference = ?").run(
      init.authorization_url,
      init.access_code,
      paymentReference
    );
    redirect(init.authorization_url);
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    db.prepare("UPDATE payments SET status = 'failed', gateway_response = ? WHERE reference = ?").run(
      error instanceof Error ? error.message : "Payment could not start",
      paymentReference
    );
    db.prepare("UPDATE service_bookings SET payment_status = 'failed' WHERE id = ?").run(booking.id);
    redirect(`/account/bookings/${reference}?payment=failed`);
  }
}

export async function cancelBookingAction(formData: FormData) {
  const user = await requireUser("/account/bookings");
  const reference = String(formData.get("reference") ?? "");
  const db = getDb();
  const booking = db
    .prepare("SELECT id, status, payment_status FROM service_bookings WHERE reference = ? AND user_id = ?")
    .get(reference, user.id) as { id: number; status: string; payment_status: string } | undefined;
  if (booking && ["pending", "confirmed", "assigned"].includes(booking.status)) {
    db.prepare(
      "UPDATE service_bookings SET status = 'cancelled', cancellation_reason = 'Cancelled by customer', updated_at = datetime('now') WHERE id = ?"
    ).run(booking.id);
    await notifyAdmins({
      title: "Booking cancelled by customer",
      body: `Booking ${reference} was cancelled by the customer.`,
      link: "/admin/bookings",
      type: "booking",
    });
  }
  redirect(`/account/bookings/${reference}`);
}
