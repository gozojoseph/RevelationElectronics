import { XmasHat } from "./xmas-cup";

export function LogoMark({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <span className={`relative inline-flex shrink-0 ${className}`}>
      <svg viewBox="0 0 48 48" className="h-full w-full" role="img" aria-label="Revelation Electricals mark">
        <rect width="48" height="48" rx="12" fill="#0F2244" />
        <path d="M28 7.5 14.5 27.5h7.2L20 40.5 33.5 20h-7.4L28 7.5Z" fill="#F2B705" />
        <circle cx="36.5" cy="11.5" r="3.2" fill="#3B8FFB" />
      </svg>
      <XmasHat />
    </span>
  );
}

export function Logo({
  className = "",
  variant = "dark",
  compact = false,
}: {
  className?: string;
  variant?: "dark" | "light";
  compact?: boolean;
}) {
  return (
    <span className={`flex items-center gap-2.5 ${className}`}>
      <LogoMark className={compact ? "h-9 w-9" : "h-10 w-10"} />
      <span className="flex flex-col leading-none">
        <span
          className={`text-[15px] font-extrabold tracking-tight sm:text-base ${
            variant === "light" ? "text-white" : "text-navy-950"
          }`}
        >
          REVELATION
        </span>
        <span
          className={`mt-0.5 text-[9.5px] font-semibold tracking-[0.32em] ${
            variant === "light" ? "text-gold-300" : "text-electric-700"
          }`}
        >
          ELECTRICALS
        </span>
      </span>
    </span>
  );
}
