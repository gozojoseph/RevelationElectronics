import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { appointmentAvailability, isEnabled } from "@/lib/settings";
import { createBookingAction } from "@/lib/actions/booking";
import { BookingForm } from "@/components/booking-form";
import { priceLabel } from "@/lib/money";
import { Alert } from "@/components/ui";
import { paystackConfigured } from "@/lib/paystack";

export const metadata: Metadata = { title: "Book a service" };
export const dynamic = "force-dynamic";

export default async function BookPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await requireUser(`/book/${slug}`);
  const db = getDb();
  const service = db
    .prepare("SELECT * FROM services WHERE slug = ? AND active = 1 AND deleted_at IS NULL")
    .get(slug) as
    | {
        id: number;
        name: string;
        slug: string;
        summary: string | null;
        price_pesewas: number;
        pricing_type: string;
        allow_online_payment: number;
        allow_pay_after: number;
      }
    | undefined;
  if (!service) notFound();

  const availability = appointmentAvailability();
  const booked = db
    .prepare(
      `SELECT preferred_date AS date, preferred_time AS time FROM service_bookings
       WHERE status IN ('pending','confirmed','assigned','in_progress') AND preferred_date >= date('now')`
    )
    .all() as Array<{ date: string; time: string }>;

  const upcoming = db
    .prepare("SELECT reference, preferred_date, status FROM service_bookings WHERE user_id = ? ORDER BY id DESC LIMIT 3")
    .all(user.id) as Array<{ reference: string; preferred_date: string; status: string }>;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <nav className="text-sm text-navy-500">
        <Link href="/services" className="hover:underline">Services</Link>
        <span className="mx-2">/</span>
        <Link href={`/services/${service.slug}`} className="hover:underline">{service.name}</Link>
        <span className="mx-2">/</span>
        <span className="text-navy-800">Book</span>
      </nav>

      <div className="mt-5 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="rounded-2xl border border-navy-100 bg-white p-6 sm:p-8">
          <h1 className="text-2xl font-bold">Book: {service.name}</h1>
          <p className="mt-2 text-sm text-navy-600">
            Fill in the details below. We will confirm your appointment by notification and phone call.
          </p>
          <div className="mt-6">
            <BookingForm
              action={createBookingAction}
              service={{
                id: service.id,
                name: service.name,
                price_pesewas: service.price_pesewas,
                pricing_type: service.pricing_type,
                allow_online_payment: service.allow_online_payment === 1,
                allow_pay_after: service.allow_pay_after === 1,
              }}
              availability={availability}
              booked={booked}
              user={{ name: user.name, phone: user.phone, email: user.email }}
              onlinePaymentsEnabled={isEnabled("online_payments_enabled") && paystackConfigured()}
            />
          </div>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-navy-100 bg-white p-5">
            <h2 className="text-sm font-bold tracking-wide text-navy-500 uppercase">Service summary</h2>
            <p className="mt-3 text-base font-semibold text-navy-950">{service.name}</p>
            <p className="mt-1 text-sm text-navy-600">{service.summary}</p>
            <p className="mt-3 text-lg font-bold text-navy-950">{priceLabel(service.price_pesewas, service.pricing_type)}</p>
            <p className="mt-1 text-xs text-navy-500">We confirm the final price with you before the work starts.</p>
          </div>
          <Alert tone="info">
            Our working hours are set by the business. You can only choose a time inside those hours.
          </Alert>
          {upcoming.length > 0 ? (
            <div className="rounded-2xl border border-navy-100 bg-white p-5">
              <h2 className="text-sm font-bold tracking-wide text-navy-500 uppercase">Recent bookings</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {upcoming.map((b) => (
                  <li key={b.reference}>
                    <Link href={`/account/bookings/${b.reference}`} className="text-electric-700 hover:underline">
                      {b.reference}
                    </Link>
                    <span className="text-navy-500"> · {b.preferred_date}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
