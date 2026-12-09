import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { registerAction } from "@/lib/actions/auth";
import { ActionForm } from "@/components/action-form";
import { Field, inputClass } from "@/components/ui";

export const metadata: Metadata = { title: "Create an account" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const params = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(user.role === "admin" ? "/admin" : "/account");

  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-4 py-12 lg:grid-cols-2 lg:py-16">
      <div className="hidden lg:block">
        <p className="text-xs font-bold tracking-[0.18em] text-electric-700 uppercase">Join us</p>
        <h1 className="mt-3 text-3xl font-bold">Create your customer account</h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-navy-600">
          An account lets you book electricians, track every order and keep your receipts. It takes less than a minute.
        </p>
        <ul className="mt-6 space-y-2 text-sm text-navy-700">
          {["Book a service in minutes", "Track bookings and orders", "Message the team", "Leave reviews after service"].map((item) => (
            <li key={item} className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-gold-500" />
              {item}
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-2xl border border-navy-100 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-bold">Register</h2>
        <p className="mt-1 text-sm text-navy-500">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-electric-700 hover:underline">
            Log in
          </Link>
        </p>
        <div className="mt-5">
          <ActionForm action={registerAction} submitLabel="Create account" pendingLabel="Creating account…">
            <input type="hidden" name="next" value={params.next ?? ""} />
            <Field label="Full name" htmlFor="name">
              <input id="name" name="name" autoComplete="name" required className={inputClass} />
            </Field>
            <Field label="Email address" htmlFor="email">
              <input id="email" name="email" type="email" autoComplete="email" required className={inputClass} />
            </Field>
            <Field label="Phone number" htmlFor="phone" hint="We use this to call you about your booking.">
              <input id="phone" name="phone" type="tel" autoComplete="tel" required placeholder="024 000 0000" className={inputClass} />
            </Field>
            <Field label="Password" htmlFor="password" hint="At least 8 characters.">
              <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className={inputClass} />
            </Field>
          </ActionForm>
        </div>
        <p className="mt-4 text-xs text-navy-400">
          By creating an account you agree to receive service and order notifications for your own activity.
        </p>
      </div>
    </div>
  );
}
