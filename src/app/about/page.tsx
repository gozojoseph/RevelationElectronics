import type { Metadata } from "next";
import Link from "next/link";
import { getSettings, contactDetails, businessMotto } from "@/lib/settings";
import { Card } from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata: Metadata = {
  title: "About us",
  description: "Revelation Electricals: electrical installations, repairs and quality appliances.",
};

export const dynamic = "force-dynamic";

export default function AboutPage() {
  const settings = getSettings();
  const contact = contactDetails();
  const values = (settings.about_values || "").split("|").filter(Boolean);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <p className="text-xs font-bold tracking-[0.18em] text-electric-700 uppercase">About us</p>
      <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Electrical work you can trust</h1>
      <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-navy-700">{settings.about_intro}</p>
      {businessMotto() ? (
        <p className="mt-3 text-sm font-semibold text-electric-700 italic">Motto: “{businessMotto()}”</p>
      ) : null}

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          { icon: "shield", title: "Our mission", text: settings.about_mission },
          { icon: "bulb", title: "Our vision", text: settings.about_vision },
          { icon: "users", title: "Who we serve", text: "Homeowners, landlords, tenants, shops, offices and small businesses." },
        ].map((item) => (
          <Card key={item.title} className="p-5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-navy-900 text-gold-400">
              <Icon name={item.icon} />
            </span>
            <h2 className="mt-3 text-base font-semibold">{item.title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-navy-600">{item.text}</p>
          </Card>
        ))}
      </div>

      <section className="mt-10">
        <h2 className="text-xl font-bold">Our values</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {values.map((value) => (
            <span key={value} className="rounded-full border border-navy-200 bg-white px-3.5 py-1.5 text-sm font-medium text-navy-700">
              {value}
            </span>
          ))}
        </div>
      </section>

      <section className="mt-10 grid gap-4 sm:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-base font-semibold">Why customers choose us</h2>
          <ul className="mt-3 space-y-2 text-sm text-navy-600">
            {[
              "We test every circuit before we finish.",
              "You get the price before the work starts.",
              "We keep you updated about your appointment.",
              "We supply appliances with warranty and a receipt.",
            ].map((item) => (
              <li key={item} className="flex gap-2">
                <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                {item}
              </li>
            ))}
          </ul>
        </Card>
        <Card className="p-5">
          <h2 className="text-base font-semibold">Talk to us</h2>
          <ul className="mt-3 space-y-2 text-sm text-navy-600">
            {contact.phone ? <li>Phone: <a className="font-semibold text-electric-700" href={`tel:${contact.phone}`}>{contact.phone}</a></li> : null}
            {contact.email ? <li>Email: <a className="font-semibold text-electric-700" href={`mailto:${contact.email}`}>{contact.email}</a></li> : null}
            {contact.address ? <li>Address: {contact.address}</li> : null}
            {contact.hours ? <li>Hours: {contact.hours}</li> : null}
          </ul>
          <Link href="/contact" className="mt-3 inline-block text-sm font-semibold text-electric-700 hover:underline">
            Send us a message →
          </Link>
        </Card>
      </section>
    </div>
  );
}
