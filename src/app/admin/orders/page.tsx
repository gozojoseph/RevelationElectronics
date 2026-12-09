import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime, formatMoney } from "@/lib/money";
import { Card, EmptyState, StatusBadge, inputClass } from "@/components/ui";

export const metadata: Metadata = { title: "Orders" };
export const dynamic = "force-dynamic";

const FILTERS = [
  ["", "All"],
  ["pending_payment", "Pending payment"],
  ["paid", "Paid"],
  ["processing", "Processing"],
  ["ready_for_collection", "Ready for collection"],
  ["dispatched", "Dispatched"],
  ["out_for_delivery", "Out for delivery"],
  ["completed", "Completed"],
  ["cancelled", "Cancelled"],
  ["refunded", "Refunded"],
];

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const db = getDb();
  const where: string[] = ["1 = 1"];
  const args: string[] = [];
  if (params.status) {
    where.push("o.status = ?");
    args.push(params.status);
  }
  if (params.q) {
    where.push("(o.reference LIKE ? OR o.customer_name LIKE ? OR o.phone LIKE ? OR o.email LIKE ?)");
    const like = `%${params.q}%`;
    args.push(like, like, like, like);
  }
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = 20;
  const whereSql = where.join(" AND ");
  const total = (db.prepare(`SELECT COUNT(*) AS c FROM orders o WHERE ${whereSql}`).get(...args) as { c: number }).c;
  const rows = db
    .prepare(`SELECT o.*, (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.id) AS items FROM orders o WHERE ${whereSql} ORDER BY o.id DESC LIMIT ? OFFSET ?`)
    .all(...args, pageSize, (page - 1) * pageSize) as Array<{
    id: number;
    reference: string;
    customer_name: string;
    phone: string;
    total_pesewas: number;
    status: string;
    payment_status: string;
    fulfilment: string;
    items: number;
    created_at: string;
  }>;

  return (
    <div>
      <h1 className="text-xl font-bold">Orders</h1>
      <p className="text-sm text-navy-500">{total} order{total === 1 ? "" : "s"} match this view.</p>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <form action="/admin/orders" className="flex gap-2">
          <input name="q" defaultValue={params.q ?? ""} placeholder="Search reference, name, phone or email" className={`${inputClass} sm:w-80`} />
          {params.status ? <input type="hidden" name="status" value={params.status} /> : null}
          <button type="submit" className="rounded-lg bg-navy-900 px-3 py-2 text-sm font-semibold text-white">Search</button>
        </form>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {FILTERS.map(([value, label]) => (
            <Link
              key={label}
              href={value ? `/admin/orders?status=${value}` : "/admin/orders"}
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
        <div className="mt-6"><EmptyState title="No orders in this view" description="Try another status or search term." /></div>
      ) : (
        <div className="mt-4 space-y-2">
          {rows.map((o) => (
            <Link key={o.id} href={`/admin/orders/${o.id}`}>
              <Card className="p-4 transition hover:border-electric-200">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-navy-900">{o.reference} · {formatMoney(o.total_pesewas)}</p>
                    <p className="text-xs text-navy-500">{o.customer_name} · {o.phone} · {o.items} item{o.items === 1 ? "" : "s"}</p>
                    <p className="mt-0.5 text-xs text-navy-500">{o.fulfilment === "delivery" ? "Home delivery" : "Collection"} · {formatDateTime(o.created_at)}</p>
                  </div>
                  <div className="flex gap-1.5"><StatusBadge status={o.status} /><StatusBadge status={o.payment_status} /></div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {total > pageSize ? (
        <div className="mt-4 flex justify-center gap-2 text-sm">
          {page > 1 ? <Link href={`/admin/orders?${new URLSearchParams({ ...params, page: String(page - 1) } as Record<string, string>)}`} className="rounded border border-navy-200 bg-white px-3 py-1.5">Previous</Link> : null}
          <span className="px-2 py-1.5 text-navy-500">Page {page} of {Math.ceil(total / pageSize)}</span>
          {page * pageSize < total ? <Link href={`/admin/orders?${new URLSearchParams({ ...params, page: String(page + 1) } as Record<string, string>)}`} className="rounded border border-navy-200 bg-white px-3 py-1.5">Next</Link> : null}
        </div>
      ) : null}
    </div>
  );
}
