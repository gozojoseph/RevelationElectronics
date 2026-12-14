import Image from "next/image";
import Link from "next/link";
import { getDb } from "@/lib/db";
import { getSettings, whatsappLink, isEnabled } from "@/lib/settings";
import { ButtonLink, Card, SectionHeading, Stars } from "@/components/ui";
import { Icon } from "@/components/icons";
import { ServiceCard, type ServiceCardData } from "@/components/service-card";
import { ProductCard, type ProductCardData } from "@/components/product-card";
import { Reveal } from "@/components/reveal";
import { HeroLamp } from "@/components/hero-lamp";

export const dynamic = "force-dynamic";

const WHY = [
  { icon: "shield", title: "Safety first", text: "Every job is tested and left safe. We explain what we did and why." },
  { icon: "wallet", title: "Clear pricing", text: "You get a price before work starts. No surprise charges." },
  { icon: "clock", title: "On time", text: "We confirm your appointment and tell you if anything changes." },
  { icon: "box", title: "Quality appliances", text: "Appliances carry the manufacturer warranty and a shop receipt." },
];

const STEPS = [
  { title: "Choose a service", text: "Browse our services and pick what you need." },
  { title: "Pick a date and time", text: "Choose an available slot that suits you." },
  { title: "Tell us the details", text: "Describe the problem and add photos if you can." },
  { title: "We confirm and attend", text: "We confirm the appointment and track it with you." },
];

export default async function HomePage() {
  const db = getDb();
  const settings = getSettings();

  const featuredServices = db
    .prepare(
      `SELECT s.*, c.icon FROM services s LEFT JOIN service_categories c ON c.id = s.category_id
       WHERE s.active = 1 AND s.deleted_at IS NULL
       ORDER BY s.featured DESC, s.id ASC LIMIT 6`
    )
    .all() as Array<ServiceCardData & { featured: number }>;

  const popular = db
    .prepare(
      `SELECT id, name, slug, brand, price_pesewas, discount_pesewas, stock, image_url FROM products
       WHERE active = 1 AND deleted_at IS NULL AND featured = 1 ORDER BY id LIMIT 4`
    )
    .all() as ProductCardData[];

  const offers = db
    .prepare(
      `SELECT id, name, slug, brand, price_pesewas, discount_pesewas, stock, image_url FROM products
       WHERE active = 1 AND deleted_at IS NULL AND discount_pesewas > 0 AND discount_pesewas < price_pesewas
       ORDER BY discount_pesewas ASC LIMIT 3`
    )
    .all() as ProductCardData[];

  const reviews = db
    .prepare(
      `SELECT r.rating, r.title, r.body, r.created_at, u.name AS customer, s.name AS service_name
       FROM reviews r JOIN users u ON u.id = r.user_id LEFT JOIN services s ON s.id = r.service_id
       WHERE r.status = 'approved' ORDER BY r.created_at DESC LIMIT 3`
    )
    .all() as Array<{ rating: number; title: string | null; body: string; created_at: string; customer: string; service_name: string | null }>;

  const ratingRow = db
    .prepare("SELECT COUNT(*) AS count, AVG(rating) AS avg FROM reviews WHERE status = 'approved'")
    .get() as { count: number; avg: number | null };

  const faqs = db.prepare("SELECT * FROM faqs WHERE active = 1 ORDER BY sort_order, id").all() as Array<{
    id: number;
    question: string;
    answer: string;
  }>;

  const announcement = db
    .prepare("SELECT * FROM announcements WHERE active = 1 ORDER BY created_at DESC LIMIT 1")
    .get() as { id: number; title: string; body: string } | undefined;

  return (
    <>
      {announcement && isEnabled("announcements_enabled") ? (
        <div className="bg-gold-500 text-navy-950">
          <div className="mx-auto max-w-6xl px-4 py-2 text-center text-sm font-semibold">
            {announcement.title} — <span className="font-normal">{announcement.body}</span>
          </div>
        </div>
      ) : null}

      <section data-light="off" className="relative overflow-hidden bg-navy-950 text-white">
        <div className="absolute inset-0" aria-hidden="true">
          <Image
            src="/images/hero-technician.jpg"
            alt=""
            fill
            priority
            sizes="100vw"
            className="hero-photo object-cover object-[50%_12%]"
          />
          <div className="hero-veil absolute inset-0 bg-gradient-to-r from-navy-950/95 via-navy-950/90 to-navy-950/60 sm:from-navy-950 sm:via-navy-950/80 sm:to-navy-950/20" />
          <div className="hero-veil hero-veil-bottom absolute inset-0 bg-gradient-to-t from-navy-950/80 via-transparent to-transparent" />
        </div>
        <HeroLamp />
        <Reveal className="relative mx-auto max-w-6xl px-4 py-16 sm:py-24">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide">
            <span className="h-1.5 w-1.5 rounded-full bg-gold-400" />
            Electrical services and appliances
          </span>
          <h1 className="mt-5 max-w-2xl text-3xl leading-tight font-extrabold text-white sm:text-5xl">
            {settings.hero_headline || "Powering Your World, One Connection at a Time."}
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-navy-200 sm:text-lg">
            {settings.hero_subtext ||
              "Reliable electrical installations, repairs and quality electrical appliances you can trust."}
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/services" variant="gold" className="px-6 py-3 text-base">
              Book a Service
            </ButtonLink>
            <ButtonLink href="/shop" variant="outline" className="border-white/30 bg-white/5 px-6 py-3 text-base text-white hover:bg-white/10">
              Explore Our Shop
            </ButtonLink>
          </div>
          <dl className="mt-12 grid max-w-2xl grid-cols-2 gap-6 border-t border-white/15 pt-6 sm:grid-cols-4">
            {[
              ["Skilled", "technicians"],
              ["Online or", "after service"],
              ["Delivery", "or collection"],
              ["Warranty", "on appliances"],
            ].map(([a, b]) => (
              <div key={a + b}>
                <dt className="text-sm font-bold text-white">{a}</dt>
                <dd className="text-xs text-navy-300">{b}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <Reveal>
          <SectionHeading
            eyebrow="What we do"
            title="Electrical services you can rely on"
            description="From a faulty socket to a full installation, our technicians handle the work safely and cleanly."
            action={<ButtonLink href="/services" variant="outline">All services</ButtonLink>}
          />
        </Reveal>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {featuredServices.map((service, index) => (
            <Reveal key={service.id} className="h-full" delay={(index % 3) * 90}>
              <ServiceCard service={service} />
            </Reveal>
          ))}
        </div>
      </section>

      <section className="bg-white py-14">
        <div className="mx-auto max-w-6xl px-4">
          <Reveal>
            <SectionHeading
              eyebrow="Shop"
              title="Popular appliances"
              description="Quality appliances with warranty and a shop receipt. Pay online and choose delivery or collection."
              action={<ButtonLink href="/shop" variant="outline">Browse the shop</ButtonLink>}
            />
          </Reveal>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {popular.map((product, index) => (
              <Reveal key={product.id} className="h-full [&>*]:h-full" delay={(index % 4) * 80}>
                <ProductCard product={product} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <Reveal>
          <SectionHeading eyebrow="Why choose us" title="Work done right the first time" />
        </Reveal>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {WHY.map((item, index) => (
            <Reveal key={item.title} className="h-full [&>*]:h-full" delay={(index % 4) * 80}>
              <Card className="p-5">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-electric-50 text-electric-700">
                  <Icon name={item.icon} />
                </span>
                <h3 className="mt-3 text-base font-semibold">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-navy-600">{item.text}</p>
              </Card>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="bg-navy-950 py-14 text-white">
        <div className="mx-auto max-w-6xl px-4">
          <Reveal>
            <p className="mb-2 text-xs font-bold tracking-[0.18em] text-gold-400 uppercase">How it works</p>
            <h2 className="text-2xl font-bold text-white sm:text-3xl">Booking a service takes four steps</h2>
          </Reveal>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, index) => (
              <Reveal key={step.title} delay={(index % 4) * 80} className="h-full">
                <div className="h-full rounded-xl border border-white/10 bg-white/5 p-5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gold-500 text-sm font-bold text-navy-950">
                    {index + 1}
                  </span>
                  <h3 className="mt-3 text-base font-semibold text-white">{step.title}</h3>
                  <p className="mt-1.5 text-sm text-navy-300">{step.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
          <Reveal className="mt-8" delay={200}>
            <ButtonLink href="/services" variant="electric">Start a booking</ButtonLink>
          </Reveal>
        </div>
      </section>

      {offers.length > 0 ? (
        <section className="mx-auto max-w-6xl px-4 py-14">
          <Reveal>
            <SectionHeading eyebrow="Special offers" title="Deals on selected appliances" />
          </Reveal>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {offers.map((product, index) => (
              <Reveal key={product.id} className="h-full [&>*]:h-full" delay={(index % 3) * 90}>
                <ProductCard product={product} />
              </Reveal>
            ))}
          </div>
        </section>
      ) : null}

      {reviews.length > 0 ? (
        <section className="bg-white py-14">
          <div className="mx-auto max-w-6xl px-4">
            <Reveal>
              <SectionHeading
                eyebrow="Customer reviews"
                title="What customers say"
                description={
                  ratingRow.count > 0
                    ? `${ratingRow.count} approved reviews, average ${Number(ratingRow.avg).toFixed(1)} out of 5.`
                    : undefined
                }
              />
            </Reveal>
            <div className="grid gap-4 sm:grid-cols-3">
              {reviews.map((review, i) => (
                <Reveal key={i} className="h-full [&>*]:h-full" delay={(i % 3) * 90}>
                  <Card className="p-5">
                    <Stars rating={review.rating} />
                    {review.title ? <h3 className="mt-2 text-base font-semibold">{review.title}</h3> : null}
                    <p className="mt-2 text-sm leading-relaxed text-navy-600">{review.body}</p>
                    <p className="mt-3 text-xs font-semibold text-navy-500">
                      {review.customer}
                      {review.service_name ? ` · ${review.service_name}` : ""}
                    </p>
                  </Card>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className="mx-auto max-w-6xl px-4 py-14">
        <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr]">
          <Reveal from="left" className="h-full">
            <SectionHeading eyebrow="Questions" title="Frequently asked questions" />
            <p className="text-sm text-navy-600">
              Still need help?{" "}
              <Link href="/contact" className="font-semibold text-electric-700 hover:underline">
                Contact us
              </Link>
              {settings.whatsapp_number ? (
                <>
                  {" "}or{" "}
                  <a
                    href={whatsappLink(settings.whatsapp_number, "Hello Revelation Electricals, I have a question.")}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-electric-700 hover:underline"
                  >
                    chat on WhatsApp
                  </a>
                </>
              ) : null}
              .
            </p>
          </Reveal>
          <Reveal from="right" className="space-y-2">
            {faqs.map((faq) => (
              <details key={faq.id} className="group rounded-xl border border-navy-100 bg-white p-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-navy-900">
                  {faq.question}
                  <Icon name="arrow" className="h-4 w-4 shrink-0 rotate-90 text-navy-400 transition group-open:-rotate-90" />
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-navy-600">{faq.answer}</p>
              </details>
            ))}
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16">
        <Reveal className="overflow-hidden rounded-2xl bg-linear-to-r from-navy-900 to-electric-800 p-8 text-white sm:p-10">
          <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-2xl font-bold text-white">Need an electrician or a new appliance?</h2>
              <p className="mt-2 max-w-xl text-sm text-navy-200">
                Book a service or order from the shop. Pay online with Mobile Money or card, or pay after the service.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <ButtonLink href="/services" variant="gold">Book a service</ButtonLink>
              <ButtonLink href="/shop" variant="outline" className="border-white/40 bg-transparent text-white hover:bg-white/10">
                Shop now
              </ButtonLink>
            </div>
          </div>
        </Reveal>
        <p className="mt-4 text-center text-xs text-navy-400">
          Not sure what your installation needs? Send us a message and we will explain your options.
        </p>
      </section>
    </>
  );
}
