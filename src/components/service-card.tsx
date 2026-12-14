import Link from "next/link";
import { buttonStyles } from "./ui";
import { Icon } from "./icons";

export type ServiceCardData = {
  id: number;
  name: string;
  slug: string;
  summary: string | null;
  price_pesewas: number;
  pricing_type: string;
  duration_minutes: number;
  icon?: string | null;
};

export function ServiceCard({ service }: { service: ServiceCardData }) {
  const hours = Math.round((service.duration_minutes / 60) * 10) / 10;
  return (
    <div className="group flex h-full flex-col rounded-2xl border border-navy-100 bg-white p-5 transition hover:-translate-y-0.5 hover:border-electric-200 hover:shadow-md">
      <Link href={`/services/${service.slug}`} className="flex flex-1 flex-col">
        <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-gold-400">
          <Icon name={service.icon ?? "wrench"} className="h-5 w-5" />
        </span>
        <h3 className="text-base font-semibold text-navy-950 group-hover:text-electric-700">{service.name}</h3>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-navy-600">{service.summary}</p>
      </Link>
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-navy-100 pt-3">
        <span className="flex items-center gap-1 text-xs text-navy-500">
          <Icon name="clock" className="h-3.5 w-3.5" />
          About {hours}h
        </span>
        <Link href={`/book/${service.slug}`} className={`${buttonStyles.electric} px-3.5 py-2 text-xs`}>
          Book now
        </Link>
      </div>
    </div>
  );
}
