import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/money";
import { deleteReviewAction } from "@/lib/actions/shop";
import { ButtonLink, Card, EmptyState, Stars, StatusBadge } from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata: Metadata = { title: "My reviews" };
export const dynamic = "force-dynamic";

export default async function MyReviewsPage() {
  const user = await requireUser("/account/reviews");
  const rows = getDb()
    .prepare(
      `SELECT r.*, s.name AS service_name, p.name AS product_name
       FROM reviews r LEFT JOIN services s ON s.id = r.service_id LEFT JOIN products p ON p.id = r.product_id
       WHERE r.user_id = ? ORDER BY r.id DESC`
    )
    .all(user.id) as Array<{
    id: number;
    kind: string;
    rating: number;
    title: string | null;
    body: string;
    status: string;
    admin_response: string | null;
    created_at: string;
    service_name: string | null;
    product_name: string | null;
  }>;

  return (
    <div>
      <h2 className="text-xl font-bold">My reviews</h2>
      <p className="mt-1 text-sm text-navy-500">Reviews are checked by our team before they appear on the site.</p>

      {rows.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No reviews yet"
            description="After a completed service or order you can rate what you received."
            icon={<Icon name="star" className="h-10 w-10" />}
            action={<ButtonLink href="/account/bookings" variant="electric">View my bookings</ButtonLink>}
          />
        </div>
      ) : (
        <ul className="mt-5 space-y-3">
          {rows.map((r) => (
            <li key={r.id}>
              <Card className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <Stars rating={r.rating} />
                    <p className="mt-1 text-sm font-semibold text-navy-900">
                      {r.service_name ?? r.product_name ?? "Review"}
                    </p>
                    <p className="text-xs text-navy-400">{r.kind} · {formatDate(r.created_at)}</p>
                  </div>
                  <StatusBadge status={r.status} />
                </div>
                {r.title ? <p className="mt-2 text-sm font-semibold">{r.title}</p> : null}
                <p className="mt-1 text-sm text-navy-600">{r.body}</p>
                {r.admin_response ? (
                  <div className="mt-2 rounded-lg bg-navy-50 p-3 text-sm text-navy-700">
                    <span className="font-semibold">Reply: </span>{r.admin_response}
                  </div>
                ) : null}
                <form action={deleteReviewAction} className="mt-3">
                  <input type="hidden" name="id" value={r.id} />
                  <button type="submit" className="text-xs font-semibold text-red-600 hover:underline">Delete review</button>
                </form>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-xs text-navy-500">
        You can write a review from a completed <Link href="/account/bookings" className="font-semibold text-electric-700 hover:underline">booking</Link> or a completed <Link href="/account/orders" className="font-semibold text-electric-700 hover:underline">order</Link>.
      </p>
    </div>
  );
}
