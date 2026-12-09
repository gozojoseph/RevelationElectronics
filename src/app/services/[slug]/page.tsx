import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db";
import { priceLabel } from "@/lib/money";
import { getCurrentUser } from "@/lib/auth";
import { Stars, buttonStyles } from "@/components/ui";
import { Icon } from "@/components/icons";
import { ServiceCard, type ServiceCardData } from "@/components/service-card";

export const dynamic = "force-dynamic";

type ServiceRow = {
  id: number;
  name: string;
  slug: string;
  summary: string | null;
  description: string | null;
  price_pesewas: number;
  pricing_type: string;
  duration_minutes: number;
  service_area: string | null;
  allow_online_payment: number;
  allow_pay_after: number;
  category_name: string | null;
  category_icon: string | null;
};

async function loadService(slug: string) {
  return getDb()
    .prepare(
      `SELECT s.*, c.name AS category_name, c.icon AS category_icon
       FROM services s LEFT JOIN service_categories c ON c.id = s.category_id
       WHERE s.slug = ? AND s.active = 1 AND s.deleted_at IS NULL`
    )
    .get(slug) as ServiceRow | undefined;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const service = await loadService(slug);
  if (!service) return { title: "Service not found" };
  return { title: service.name, description: service.summary ?? undefined };
}

export default async function ServicePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const service = await loadService(slug);
  if (!service) notFound();
  const db = getDb();
  const user = await getCurrentUser();

  const related = db
    .prepare(
      `SELECT s.*, c.icon FROM services s LEFT JOIN service_categories c ON c.id = s.category_id
       WHERE s.active = 1 AND s.deleted_at IS NULL AND s.id != ? AND s.category_id = ?
       ORDER BY s.featured DESC LIMIT 3`
    )
    .all(service.id, (service as unknown as { category_id: number }).category_id) as Array<ServiceCardData>;

  const reviewRow = db
    .prepare(
      "SELECT COUNT(*) AS count, AVG(rating) AS avg FROM reviews WHERE service_id = ? AND status = 'approved'"
    )
    .get(service.id) as { count: number; avg: number | null };

  const reviews = db
    .prepare(
      `SELECT r.rating, r.title, r.body, r.admin_response, u.name AS customer
       FROM reviews r JOIN users u ON u.id = r.user_id
       WHERE r.service_id = ? AND r.status = 'approved' ORDER BY r.created_at DESC LIMIT 5`
    )
    .all(service.id) as Array<{ rating: number; title: string | null; body: string; admin_response: string | null; customer: string }>;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <nav className="text-sm text-navy-500" aria-label="Breadcrumb">
        <Link href="/services" className="hover:underline">Services</Link>
        <span className="mx-2">/</span>
        <span className="text-navy-800">{service.name}</span>
      </nav>

      <div className="mt-5 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <div className="rounded-2xl border border-navy-100 bg-white p-6 sm:p-8">
            <span className="inline-flex items-center gap-2 rounded-full bg-electric-50 px-3 py-1 text-xs font-semibold text-electric-800">
              <Icon name={service.category_icon ?? "wrench"} className="h-3.5 w-3.5" />
              {service.category_name ?? "Electrical service"}
            </span>
            <h1 className="mt-4 text-2xl font-bold sm:text-3xl">{service.name}</h1>
            <p className="mt-3 text-[15px] leading-relaxed text-navy-600">{service.summary}</p>

            <dl className="mt-6 grid grid-cols-2 gap-4 border-y border-navy-100 py-4 sm:grid-cols-3">
              <div>
                <dt className="text-xs font-semibold tracking-wide text-navy-500 uppercase">Price</dt>
                <dd className="mt-1 text-base font-bold text-navy-950">
                  {priceLabel(service.price_pesewas, service.pricing_type)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold tracking-wide text-navy-500 uppercase">Duration</dt>
                <dd className="mt-1 text-base font-bold text-navy-950">
                  About {Math.round((service.duration_minutes / 60) * 10) / 10} hours
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold tracking-wide text-navy-500 uppercase">Payment</dt>
                <dd className="mt-1 text-sm font-semibold text-navy-950">
                  {service.allow_online_payment ? "Online" : ""}
                  {service.allow_online_payment && service.allow_pay_after ? " or " : ""}
                  {service.allow_pay_after ? "After service" : ""}
                </dd>
              </div>
            </dl>

            <h2 className="mt-6 text-lg font-bold">What this service covers</h2>
            <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-navy-700">{service.description}</p>

            <div className="mt-6 rounded-xl bg-navy-50 p-4 text-sm text-navy-700">
              <p className="flex items-start gap-2">
                <Icon name="pin" className="mt-0.5 h-4 w-4 shrink-0 text-electric-700" />
                <span>{service.service_area || "We serve homes and businesses within our coverage area. Tell us your location when you book."}</span>
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-navy-100 bg-white p-6 sm:p-8">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-lg font-bold">Customer reviews</h2>
              {reviewRow.count > 0 ? (
                <div className="flex items-center gap-2">
                  <Stars rating={Math.round(Number(reviewRow.avg ?? 0))} />
                  <span className="text-sm font-semibold text-navy-700">
                    {Number(reviewRow.avg).toFixed(1)} ({reviewRow.count})
                  </span>
                </div>
              ) : null}
            </div>
            {reviews.length === 0 ? (
              <p className="mt-3 text-sm text-navy-500">No reviews for this service yet. After a completed booking you can be the first.</p>
            ) : (
              <ul className="mt-4 space-y-4">
                {reviews.map((review, i) => (
                  <li key={i} className="border-t border-navy-100 pt-4 first:border-0 first:pt-0">
                    <Stars rating={review.rating} />
                    {review.title ? <p className="mt-1.5 text-sm font-semibold">{review.title}</p> : null}
                    <p className="mt-1 text-sm leading-relaxed text-navy-600">{review.body}</p>
                    <p className="mt-1.5 text-xs font-semibold text-navy-500">{review.customer}</p>
                    {review.admin_response ? (
                      <div className="mt-2 rounded-lg bg-navy-50 p-3 text-sm text-navy-700">
                        <span className="font-semibold">Revelation Electricals replied: </span>
                        {review.admin_response}
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-navy-100 bg-white p-6 shadow-sm">
            <p className="text-sm text-navy-500">Starting price</p>
            <p className="mt-1 text-2xl font-bold text-navy-950">{priceLabel(service.price_pesewas, service.pricing_type)}</p>
            <p className="mt-1 text-xs text-navy-500">Final price is confirmed before work starts.</p>
            <Link href={`/book/${service.slug}`} className={`${buttonStyles.electric} mt-5 w-full`}>
              Book this service
            </Link>
            {!user ? (
              <p className="mt-2 text-center text-xs text-navy-500">You need an account to book. It takes a minute.</p>
            ) : null}
            <ul className="mt-5 space-y-2 border-t border-navy-100 pt-4 text-sm text-navy-600">
              <li className="flex items-center gap-2"><Icon name="check" className="h-4 w-4 text-emerald-600" /> Choose your own date</li>
              <li className="flex items-center gap-2"><Icon name="check" className="h-4 w-4 text-emerald-600" /> Add photos of the problem</li>
              <li className="flex items-center gap-2"><Icon name="check" className="h-4 w-4 text-emerald-600" /> Pay online or after service</li>
            </ul>
          </div>
        </aside>
      </div>

      {related.length > 0 ? (
        <div className="mt-12">
          <h2 className="text-xl font-bold">Related services</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {related.map((item) => (
              <ServiceCard key={item.id} service={item} />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
