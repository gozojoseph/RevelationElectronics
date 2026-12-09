import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime } from "@/lib/money";
import { moderateReviewAction, respondToReviewAction } from "@/lib/actions/admin";
import { ActionForm } from "@/components/action-form";
import { Card, EmptyState, Field, StatusBadge, Stars, inputClass } from "@/components/ui";

export const metadata: Metadata = { title: "Reviews" };
export const dynamic = "force-dynamic";

export default async function AdminReviewsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireAdmin();
  const { status } = await searchParams;
  const db = getDb();
  const reviews = db
    .prepare(
      `SELECT r.*, u.name AS customer, s.name AS service_name, p.name AS product_name
       FROM reviews r JOIN users u ON u.id = r.user_id
       LEFT JOIN services s ON s.id = r.service_id LEFT JOIN products p ON p.id = r.product_id
       ${status ? "WHERE r.status = ?" : ""} ORDER BY CASE r.status WHEN 'pending' THEN 0 ELSE 1 END, r.id DESC LIMIT 100`
    )
    .all(...(status ? [status] : [])) as Array<{
    id: number;
    kind: string;
    rating: number;
    title: string | null;
    body: string;
    status: string;
    admin_response: string | null;
    created_at: string;
    customer: string;
    service_name: string | null;
    product_name: string | null;
    booking_id: number | null;
    order_id: number | null;
  }>;

  const counts = db.prepare("SELECT status, COUNT(*) AS c FROM reviews GROUP BY status").all() as Array<{ status: string; c: number }>;
  const total = counts.reduce((s, c) => s + c.c, 0);

  return (
    <div>
      <h1 className="text-xl font-bold">Reviews</h1>
      <p className="text-sm text-navy-500">{total} reviews. Only approved reviews show on the public site.</p>

      <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
        {[["", "All"], ["pending", "Pending"], ["approved", "Approved"], ["hidden", "Hidden"]].map(([value, label]) => (
          <Link key={label} href={value ? `/admin/reviews?status=${value}` : "/admin/reviews"}
            className={`rounded-full border px-3 py-1.5 font-semibold ${(status ?? "") === value ? "border-navy-900 bg-navy-900 text-white" : "border-navy-200 bg-white text-navy-700"}`}>
            {label}
          </Link>
        ))}
      </div>

      {reviews.length === 0 ? (
        <div className="mt-6"><EmptyState title="No reviews" description="Customer reviews appear after completed bookings and orders." /></div>
      ) : (
        <ul className="mt-4 space-y-3">
          {reviews.map((r) => (
            <li key={r.id}>
              <Card className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <Stars rating={r.rating} />
                    <p className="mt-1 text-sm font-semibold text-navy-900">
                      {r.service_name ?? r.product_name ?? "Review"} <span className="font-normal text-navy-500">({r.kind})</span>
                    </p>
                    <p className="text-xs text-navy-500">{r.customer} · {formatDateTime(r.created_at)}
                      {r.booking_id ? <> · <Link href={`/admin/bookings/${r.booking_id}`} className="text-electric-700 hover:underline">booking</Link></> : null}
                    </p>
                  </div>
                  <StatusBadge status={r.status} />
                </div>
                {r.title ? <p className="mt-2 text-sm font-semibold">{r.title}</p> : null}
                <p className="mt-1 text-sm text-navy-600">{r.body}</p>
                {r.admin_response ? <p className="mt-2 rounded-lg bg-navy-50 p-2 text-xs text-navy-700"><span className="font-semibold">Your reply: </span>{r.admin_response}</p> : null}

                <div className="mt-3 flex flex-wrap gap-2">
                  {r.status !== "approved" ? (
                    <form action={moderateReviewAction}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="status" value="approved" />
                      <button type="submit" className="rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">Approve</button>
                    </form>
                  ) : null}
                  {r.status !== "hidden" ? (
                    <form action={moderateReviewAction}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="status" value="hidden" />
                      <button type="submit" className="rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50">Hide</button>
                    </form>
                  ) : null}
                </div>

                <div className="mt-3 border-t border-navy-100 pt-3">
                  <ActionForm action={respondToReviewAction} submitLabel="Post reply" variant="outline">
                    <input type="hidden" name="id" value={r.id} />
                    <Field label="Public reply" htmlFor={`response-${r.id}`}>
                      <textarea id={`response-${r.id}`} name="response" rows={2} maxLength={1000} defaultValue={r.admin_response ?? ""} className={inputClass} />
                    </Field>
                  </ActionForm>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
