import Image from "next/image";

/**
 * A Christmas hat shown on the top-left corner of the logo.
 * It shows from 1 December until 31 January, then it is hidden.
 * It is gone on 1 February.
 */
export function isXmasSeason(now = new Date()): boolean {
  const month = now.getMonth(); // 0 = January
  return month === 11 || month === 0; // December and January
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
