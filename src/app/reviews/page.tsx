import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/money";
import { Card, EmptyState, Stars } from "@/components/ui";

export const metadata: Metadata = { title: "Customer reviews" };
export const dynamic = "force-dynamic";

export default async function ReviewsPage() {
  const db = getDb();
  const reviews = db
    .prepare(
      `SELECT r.*, u.name AS customer, s.name AS service_name, s.slug AS service_slug,
              p.name AS product_name, p.slug AS product_slug
       FROM reviews r JOIN users u ON u.id = r.user_id
       LEFT JOIN services s ON s.id = r.service_id
       LEFT JOIN products p ON p.id = r.product_id
       WHERE r.status = 'approved' ORDER BY r.created_at DESC LIMIT 100`
    )
    .all() as Array<{
    id: number;
    rating: number;
    title: string | null;
    body: string;
    admin_response: string | null;
    created_at: string;
    customer: string;
    service_name: string | null;
    service_slug: string | null;
    product_name: string | null;
    product_slug: string | null;
  }>;

  const total = reviews.length;
  const avg = total ? reviews.reduce((sum, r) => sum + r.rating, 0) / total : 0;
  const distribution = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: reviews.filter((r) => r.rating === star).length,
  }));

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <p className="text-xs font-bold tracking-[0.18em] text-electric-700 uppercase">Reviews</p>
      <h1 className="mt-2 text-3xl font-bold">What our customers say</h1>
      <p className="mt-3 max-w-2xl text-sm text-navy-600">
        Only verified customers can review a service or a product. Every review is checked by our team before it appears here.
      </p>

      {total === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No approved reviews yet"
            description="Reviews appear here after customers complete a service or an order."
          />
        </div>
      ) : (
        <div className="mt-8 grid gap-6 lg:grid-cols-[280px_1fr]">
          <Card className="h-fit p-5">
            <p className="text-4xl font-bold text-navy-950">{avg.toFixed(1)}</p>
            <Stars rating={Math.round(avg)} className="mt-1" />
            <p className="mt-1 text-sm text-navy-500">{total} approved review{total === 1 ? "" : "s"}</p>
            <div className="mt-4 space-y-1.5">
              {distribution.map((d) => (
                <div key={d.star} className="flex items-center gap-2 text-xs">
                  <span className="w-3 text-navy-600">{d.star}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-navy-100">
                    <div className="h-full bg-gold-500" style={{ width: `${total ? (d.count / total) * 100 : 0}%` }} />
                  </div>
                  <span className="w-6 text-right text-navy-500">{d.count}</span>
                </div>
              ))}
            </div>
          </Card>

          <ul className="space-y-3">
            {reviews.map((review) => (
              <li key={review.id}>
                <Card className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Stars rating={review.rating} />
                    <span className="text-xs text-navy-400">{formatDate(review.created_at)}</span>
                  </div>
                  {review.title ? <h2 className="mt-2 text-base font-semibold">{review.title}</h2> : null}
                  <p className="mt-1.5 text-sm leading-relaxed text-navy-600">{review.body}</p>
                  <p className="mt-2 text-xs text-navy-500">
                    <span className="font-semibold text-navy-700">{review.customer}</span>
                    {review.service_name ? (
                      <>
                        {" · "}
                        <Link href={`/services/${review.service_slug}`} className="text-electric-700 hover:underline">
                          {review.service_name}
                        </Link>
                      </>
                    ) : null}
                    {review.product_name ? (
                      <>
                        {" · "}
                        <Link href={`/shop/${review.product_slug}`} className="text-electric-700 hover:underline">
                          {review.product_name}
                        </Link>
                      </>
                    ) : null}
                  </p>
                  {review.admin_response ? (
                    <div className="mt-3 rounded-lg bg-navy-50 p-3 text-sm text-navy-700">
                      <span className="font-semibold">Revelation Electricals replied: </span>
                      {review.admin_response}
                    </div>
                  ) : null}
                </Card>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
