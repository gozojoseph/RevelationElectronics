import Image from "next/image";

/**
 * A Christmas hat shown on the top-left corner of the logo.
 * It shows from 1 December until 14 January, then it is hidden.
 */
export function isXmasSeason(now = new Date()): boolean {
  const month = now.getMonth(); // 0 = January
  const day = now.getDate();
  if (month === 11) return true; // December
  if (month === 0) return day <= 14; // 1 to 14 January
  return false;
}

export function XmasHat({
  className = "",
  width = 26,
}: {
  className?: string;
  width?: number;
}) {
  if (!isXmasSeason()) return null;
  return (
    <span
      role="img"
      aria-label="Merry Christmas from Revelation Electricals"
      title="Merry Christmas from Revelation Electricals"
      className={`pointer-events-none absolute -top-1.5 -left-1.5 z-10 -rotate-[14deg] drop-shadow ${className}`}
      style={{ width }}
    >
      <Image
        src="/images/santa-hat.webp"
        alt=""
        width={width}
        height={Math.round((width * 700) / 910)}
        className="h-auto w-full"
      />
    </span>
  );
}
