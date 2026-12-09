import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { Card, EmptyState, StatusBadge, inputClass } from "@/components/ui";

export const metadata: Metadata = { title: "Bookings" };
export const dynamic = "force-dynamic";

const FILTERS = [
  ["", "All"],
  ["pending", "Pending"],
  ["confirmed", "Confirmed"],
  ["assigned", "Assigned"],
  ["in_progress", "In progress"],
  ["completed", "Completed"],
  ["cancelled", "Cancelled"],
  ["rejected", "Rejected"],
];

export default async function AdminBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const db = getDb();
  const where: string[] = ["1 = 1"];
  const args: Array<string> = [];
  if (params.status) {
    where.push("b.status = ?");
    args.push(params.status);
  }
  if (params.q) {
    where.push("(b.reference LIKE ? OR b.customer_name LIKE ? OR b.customer_phone LIKE ? OR s.name LIKE ?)");
    const like = `%${params.q}%`;
    args.push(like, like, like, like);
  }
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = 20;
  const whereSql = where.join(" AND ");
  const total = (
    db.prepare(`SELECT COUNT(*) AS c FROM service_bookings b JOIN services s ON s.id = b.service_id WHERE ${whereSql}`).get(...args) as {
      c: number;
    }
  ).c;
  const rows = db
    .prepare(
      `SELECT b.*, s.name AS service, u.name AS customer_account
       FROM service_bookings b JOIN services s ON s.id = b.service_id JOIN users u ON u.id = b.user_id
       WHERE ${whereSql} ORDER BY b.id DESC LIMIT ? OFFSET ?`
    )
    .all(...args, pageSize, (page - 1) * pageSize) as Array<{
    id: number;
    reference: string;
    service: string;
    customer_name: string;
    customer_phone: string;
    preferred_date: string;
    preferred_time: string;
    status: string;
    payment_status: string;
    final_amount_pesewas: number | null;
    payment_preference: string;
    created_at: string;
  }>;

  return (
    <div>
      <h1 className="text-xl font-bold">Service bookings</h1>
      <p className="text-sm text-navy-500">{total} booking{total === 1 ? "" : "s"} match this view.</p>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <form action="/admin/bookings" className="flex gap-2">
          <input name="q" defaultValue={params.q ?? ""} placeholder="Search reference, name, phone or service" className={`${inputClass} sm:w-80`} />
          {params.status ? <input type="hidden" name="status" value={params.status} /> : null}
          <button type="submit" className="rounded-lg bg-navy-900 px-3 py-2 text-sm font-semibold text-white">Search</button>
        </form>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {FILTERS.map(([value, label]) => (
            <Link
              key={label}
              href={value ? `/admin/bookings?status=${value}` : "/admin/bookings"}
              className={`rounded-full border px-3 py-1.5 font-semibold ${
                (params.status ?? "") === value ? "border-navy-900 bg-navy-900 text-white" : "border-navy-200 bg-white text-navy-700"
              }`}
            >
              {label}
            </Link>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="mt-6"><EmptyState title="No bookings in this view" description="Try another status or search term." /></div>
      ) : (
        <div className="mt-4 space-y-2">
          {rows.map((b) => (
            <Link key={b.id} href={`/admin/bookings/${b.id}`}>
              <Card className="p-4 transition hover:border-electric-200">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-navy-900">{b.service}</p>
                    <p className="text-xs text-navy-500">{b.reference} · {b.customer_name} · {b.customer_phone}</p>
                    <p className="mt-0.5 text-xs text-navy-500">{b.preferred_date} at {b.preferred_time}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <div className="flex gap-1.5"><StatusBadge status={b.status} /><StatusBadge status={b.payment_status} /></div>
                    <p className="text-xs font-semibold text-navy-700">
                      {b.final_amount_pesewas ? formatMoney(b.final_amount_pesewas) : b.payment_preference === "online" ? "Online" : "Pay after"}
                    </p>
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {total > pageSize ? (
        <div className="mt-4 flex justify-center gap-2 text-sm">
          {page > 1 ? <Link href={`/admin/bookings?${new URLSearchParams({ ...params, page: String(page - 1) } as Record<string, string>)}`} className="rounded border border-navy-200 bg-white px-3 py-1.5">Previous</Link> : null}
          <span className="px-2 py-1.5 text-navy-500">Page {page} of {Math.ceil(total / pageSize)}</span>
          {page * pageSize < total ? <Link href={`/admin/bookings?${new URLSearchParams({ ...params, page: String(page + 1) } as Record<string, string>)}`} className="rounded border border-navy-200 bg-white px-3 py-1.5">Next</Link> : null}
        </div>
      ) : null}
    </div>
  );
}
