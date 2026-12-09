import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { ButtonLink, Card, EmptyState, StatusBadge, buttonStyles } from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata: Metadata = { title: "My service bookings" };
export const dynamic = "force-dynamic";

export default async function BookingsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const user = await requireUser("/account/bookings");
  const { status } = await searchParams;
  const db = getDb();

  const rows = db
    .prepare(
      `SELECT b.*, s.name AS service, s.slug AS service_slug,
        (SELECT COUNT(*) FROM booking_attachments a WHERE a.booking_id = b.id) AS photos
       FROM service_bookings b JOIN services s ON s.id = b.service_id
       WHERE b.user_id = ? ${status ? "AND b.status = ?" : ""}
       ORDER BY b.id DESC LIMIT 100`
    )
    .all(...(status ? [user.id, status] : [user.id])) as Array<{
    id: number;
    reference: string;
    service: string;
    service_slug: string;
    preferred_date: string;
    preferred_time: string;
    status: string;
    payment_status: string;
    payment_preference: string;
    price_pesewas?: number;
    final_amount_pesewas: number | null;
    photos: number;
    created_at: string;
  }>;

  const filters = [
    ["", "All"],
    ["pending", "Pending"],
    ["confirmed", "Confirmed"],
    ["in_progress", "In progress"],
    ["completed", "Completed"],
    ["cancelled", "Cancelled"],
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Service bookings</h2>
        <ButtonLink href="/services" variant="electric">Book a service</ButtonLink>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5 text-xs">
        {filters.map(([value, label]) => (
          <Link
            key={label}
            href={value ? `/account/bookings?status=${value}` : "/account/bookings"}
            className={`rounded-full border px-3 py-1.5 font-semibold ${
              (status ?? "") === value ? "border-navy-900 bg-navy-900 text-white" : "border-navy-200 bg-white text-navy-700"
            }`}
          >
            {label}
          </Link>
        ))}
      </div>

      {rows.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No bookings found"
            description="When you book a service it will appear here with its status and payment details."
            icon={<Icon name="wrench" className="h-10 w-10" />}
            action={<ButtonLink href="/services" variant="electric">Find a service</ButtonLink>}
          />
        </div>
      ) : (
        <ul className="mt-5 space-y-3">
          {rows.map((b) => (
            <li key={b.id}>
              <Card className="p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-navy-400">{b.reference}</p>
                    <Link href={`/account/bookings/${b.reference}`} className="text-base font-semibold text-navy-900 hover:text-electric-700">
                      {b.service}
                    </Link>
                    <p className="mt-0.5 text-sm text-navy-600">
                      {b.preferred_date} at {b.preferred_time}
                    </p>
                    <p className="mt-1 text-xs text-navy-500">
                      {b.payment_preference === "online" ? "Online payment" : "Pay after service"}
                      {b.final_amount_pesewas ? ` · ${formatMoney(b.final_amount_pesewas)}` : ""}
                      {b.photos > 0 ? ` · ${b.photos} photo${b.photos === 1 ? "" : "s"}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <div className="flex gap-1.5">
                      <StatusBadge status={b.status} />
                      <StatusBadge status={b.payment_status} />
                    </div>
                    <Link href={`/account/bookings/${b.reference}`} className={`${buttonStyles.small} border border-navy-200 text-navy-700 hover:bg-navy-50`}>
                      View details
                    </Link>
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
