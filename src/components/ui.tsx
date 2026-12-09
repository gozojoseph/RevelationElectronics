import Link from "next/link";
import type { ReactNode } from "react";

export const inputClass =
  "w-full rounded-lg border border-navy-200 bg-white px-3.5 py-2.5 text-[15px] text-navy-900 placeholder:text-navy-400 shadow-xs focus:border-electric-500 focus:ring-2 focus:ring-electric-200 focus:outline-none";

export const labelClass = "mb-1.5 block text-sm font-semibold text-navy-800";

export function Field({
  label,
  htmlFor,
  hint,
  children,
  className = "",
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className={labelClass} htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint ? <p className="mt-1 text-xs text-navy-500">{hint}</p> : null}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-navy-100 bg-white shadow-sm ${className}`}>{children}</div>
  );
}

const buttonBase =
  "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60";

export const buttonStyles = {
  primary: `${buttonBase} bg-navy-900 text-white hover:bg-navy-800`,
  electric: `${buttonBase} bg-electric-600 text-white hover:bg-electric-700`,
  gold: `${buttonBase} bg-gold-500 text-navy-950 hover:bg-gold-400`,
  outline: `${buttonBase} border border-navy-200 bg-white text-navy-800 hover:border-navy-300 hover:bg-navy-50`,
  ghost: `${buttonBase} text-navy-700 hover:bg-navy-50`,
  danger: `${buttonBase} border border-red-200 bg-white text-red-700 hover:bg-red-50`,
  small: "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold",
};

export function ButtonLink({
  href,
  children,
  variant = "primary",
  className = "",
}: {
  href: string;
  children: ReactNode;
  variant?: keyof typeof buttonStyles;
  className?: string;
}) {
  return (
    <Link href={href} className={`${buttonStyles[variant]} ${className}`}>
      {children}
    </Link>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: "left" | "center";
  action?: ReactNode;
}) {
  return (
    <div
      className={`mb-8 flex flex-col gap-4 sm:flex-row ${
        align === "center" ? "sm:flex-col sm:items-center sm:text-center" : "sm:items-end sm:justify-between"
      }`}
    >
      <div className={align === "center" ? "max-w-2xl" : "max-w-2xl"}>
        {eyebrow ? (
          <p className="mb-2 text-xs font-bold tracking-[0.18em] text-electric-700 uppercase">{eyebrow}</p>
        ) : null}
        <h2 className="text-2xl font-bold sm:text-3xl">{title}</h2>
        {description ? <p className="mt-2 text-[15px] leading-relaxed text-navy-600">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function Alert({
  tone = "info",
  children,
}: {
  tone?: "info" | "success" | "error" | "warning";
  children: ReactNode;
}) {
  const tones = {
    info: "border-electric-200 bg-electric-50 text-electric-900",
    success: "border-emerald-200 bg-emerald-50 text-emerald-900",
    error: "border-red-200 bg-red-50 text-red-800",
    warning: "border-gold-300 bg-gold-50 text-gold-900",
  } as const;
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-lg border px-3.5 py-2.5 text-sm ${tones[tone]}`}>
      {children}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-navy-200 bg-white px-6 py-12 text-center">
      {icon ? <div className="mb-3 text-navy-300">{icon}</div> : null}
      <h3 className="text-base font-semibold text-navy-900">{title}</h3>
      {description ? <p className="mt-1 max-w-md text-sm text-navy-500">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

const statusTones: Record<string, string> = {
  pending: "bg-gold-100 text-gold-800 border-gold-200",
  pending_payment: "bg-gold-100 text-gold-800 border-gold-200",
  confirmed: "bg-electric-50 text-electric-800 border-electric-200",
  assigned: "bg-electric-50 text-electric-800 border-electric-200",
  processing: "bg-electric-50 text-electric-800 border-electric-200",
  in_progress: "bg-electric-50 text-electric-800 border-electric-200",
  out_for_delivery: "bg-electric-50 text-electric-800 border-electric-200",
  dispatched: "bg-electric-50 text-electric-800 border-electric-200",
  ready_for_collection: "bg-electric-50 text-electric-800 border-electric-200",
  paid: "bg-emerald-50 text-emerald-800 border-emerald-200",
  success: "bg-emerald-50 text-emerald-800 border-emerald-200",
  completed: "bg-emerald-50 text-emerald-800 border-emerald-200",
  approved: "bg-emerald-50 text-emerald-800 border-emerald-200",
  active: "bg-emerald-50 text-emerald-800 border-emerald-200",
  unpaid: "bg-navy-50 text-navy-700 border-navy-200",
  new: "bg-navy-50 text-navy-700 border-navy-200",
  read: "bg-navy-50 text-navy-700 border-navy-200",
  cancelled: "bg-red-50 text-red-700 border-red-200",
  rejected: "bg-red-50 text-red-700 border-red-200",
  failed: "bg-red-50 text-red-700 border-red-200",
  hidden: "bg-red-50 text-red-700 border-red-200",
  refunded: "bg-purple-50 text-purple-700 border-purple-200",
  partially_paid: "bg-gold-50 text-gold-800 border-gold-200",
  closed: "bg-navy-50 text-navy-600 border-navy-200",
};

export function StatusBadge({ status }: { status: string }) {
  const tone = statusTones[status] ?? "bg-navy-50 text-navy-700 border-navy-200";
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap capitalize ${tone}`}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

export function Stars({ rating, className = "" }: { rating: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`} aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          className={`h-4 w-4 ${i <= rating ? "text-gold-500" : "text-navy-200"}`}
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="m12 3 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.9 6.1 21l1.2-6.5L2.5 9.9 9.1 9 12 3Z" />
        </svg>
      ))}
    </span>
  );
}

export function MiniStat({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: ReactNode;
}) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold tracking-wide text-navy-500 uppercase">{label}</p>
        {icon ? <span className="text-navy-300">{icon}</span> : null}
      </div>
      <p className="mt-2 text-xl font-bold text-navy-950">{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-navy-500">{hint}</p> : null}
    </Card>
  );
}
