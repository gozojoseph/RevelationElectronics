import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "You are offline" };

export default function OfflinePage() {
  return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center">
      <h1 className="text-2xl font-bold">You are offline</h1>
      <p className="mt-2 text-sm text-navy-600">
        This page needs a connection. Check your data or Wi-Fi, then try again. Booking and payment always need a connection.
      </p>
      <Link href="/" className="mt-6 inline-block rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white">
        Try again
      </Link>
    </div>
  );
}
