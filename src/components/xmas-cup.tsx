/**
 * A short notice bar for the Christmas break.
 * It shows from 1 December until 15 January, then it is hidden.
 */
export function isXmasNoticeSeason(now = new Date()): boolean {
  const month = now.getMonth(); // 0 = January
  const day = now.getDate();
  if (month === 11) return true; // December
  if (month === 0) return day <= 15; // 1 to 15 January
  return false;
}

export function XmasNotice({ className = "" }: { className?: string }) {
  if (!isXmasNoticeSeason()) return null;
  return (
    <div role="status" className={`bg-gold-500 text-navy-950 ${className}`}>
      <p className="mx-auto max-w-6xl px-4 py-2 text-center text-xs font-medium sm:text-sm">
        <span aria-hidden="true" className="mr-1.5">
          🎄
        </span>
        <strong className="font-semibold">Christmas break:</strong> we close on 24, 25 and 26 December
        and on 1 January. Merry Christmas from Revelation Electricals.
      </p>
    </div>
  );
}
