import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/lib/db";
import { ServiceCard, type ServiceCardData } from "@/components/service-card";
import { EmptyState } from "@/components/ui";
import { Reveal } from "@/components/reveal";

export const metadata: Metadata = {
  title: "Electrical services",
  description: "Installations, repairs, maintenance, generators and solar electrical services.",
};

export const dynamic = "force-dynamic";

export default async function ServicesPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { category } = await searchParams;
  const db = getDb();
  const categories = db
    .prepare("SELECT * FROM service_categories WHERE active = 1 ORDER BY sort_order, name")
    .all() as Array<{ id: number; name: string; slug: string; description: string | null }>;

  const active = categories.find((c) => c.slug === category);
  const services = db
    .prepare(
      `SELECT s.*, c.icon FROM services s LEFT JOIN service_categories c ON c.id = s.category_id
       WHERE s.active = 1 AND s.deleted_at IS NULL ${active ? "AND s.category_id = ?" : ""}
       ORDER BY s.featured DESC, s.name`
    )
    .all(...(active ? [active.id] : [])) as Array<ServiceCardData & { featured: number }>;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <p className="text-xs font-bold tracking-[0.18em] text-electric-700 uppercase">Our services</p>
      <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Book a qualified electrician</h1>
      <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-navy-600">
        Choose the service you need, pick a date and time, and tell us about the job. You can pay online or pay after
        the work is done.
      </p>

      <nav className="mt-7 flex flex-wrap gap-2" aria-label="Service categories">
        <Link
          href="/services"
          className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold ${
            !active ? "border-navy-900 bg-navy-900 text-white" : "border-navy-200 bg-white text-navy-700 hover:bg-navy-50"
          }`}
        >
          All services
        </Link>
        {categories.map((c) => (
          <Link
            key={c.id}
            href={`/services?category=${c.slug}`}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold ${
              active?.id === c.id
                ? "border-navy-900 bg-navy-900 text-white"
                : "border-navy-200 bg-white text-navy-700 hover:bg-navy-50"
            }`}
          >
            {c.name}
          </Link>
        ))}
      </nav>

      {active?.description ? <p className="mt-4 text-sm text-navy-600">{active.description}</p> : null}

      {services.length === 0 ? (
        <div className="mt-8">
          <EmptyState title="No services in this category yet" description="Please check another category or contact us." />
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service, index) => (
            <Reveal key={service.id} className="h-full" delay={(index % 3) * 90}>
              <ServiceCard service={service} />
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
