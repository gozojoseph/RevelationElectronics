import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { loginAction } from "@/lib/actions/auth";
import { ActionForm } from "@/components/action-form";
import { Alert, Field, inputClass } from "@/components/ui";

export const metadata: Metadata = { title: "Login" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reset?: string; registered?: string }>;
}) {
  const params = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(user.role === "admin" ? "/admin" : "/account");

  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-4 py-12 lg:grid-cols-2 lg:py-16">
      <div className="hidden lg:block">
        <p className="text-xs font-bold tracking-[0.18em] text-electric-700 uppercase">Customer account</p>
        <h1 className="mt-3 text-3xl font-bold">Welcome back</h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-navy-600">
          Log in to track your bookings, follow your orders, message our team and keep your service history in one place.
        </p>
        <ul className="mt-6 space-y-2 text-sm text-navy-700">
          {["Track service bookings and orders", "See your payments and receipts", "Message the team directly", "Save delivery addresses"].map(
            (item) => (
              <li key={item} className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-gold-500" />
                {item}
              </li>
            )
          )}
        </ul>
      </div>

      <div className="rounded-2xl border border-navy-100 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-xl font-bold">Log in</h2>
        <p className="mt-1 text-sm text-navy-500">
          New customer?{" "}
          <Link href="/register" className="font-semibold text-electric-700 hover:underline">
            Create an account
          </Link>
        </p>

        <div className="mt-5 space-y-3">
          {params.reset ? <Alert tone="success">Your password was changed. Log in with the new password.</Alert> : null}
          {params.registered ? <Alert tone="success">Your account was created. Please log in.</Alert> : null}
        </div>

        <div className="mt-5">
          <ActionForm action={loginAction} submitLabel="Log in" pendingLabel="Logging in…">
            <input type="hidden" name="next" value={params.next ?? ""} />
            <Field label="Email address" htmlFor="email">
              <input id="email" name="email" type="email" autoComplete="email" required className={inputClass} />
            </Field>
            <Field label="Password" htmlFor="password">
              <input id="password" name="password" type="password" autoComplete="current-password" required className={inputClass} />
            </Field>
            <div className="text-right">
              <Link href="/forgot-password" className="text-sm font-semibold text-electric-700 hover:underline">
                Forgot password?
              </Link>
            </div>
          </ActionForm>
        </div>
      </div>
    </div>
  );
}
