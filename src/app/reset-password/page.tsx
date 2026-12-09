import type { Metadata } from "next";
import Link from "next/link";
import { resetPasswordAction } from "@/lib/actions/auth";
import { ActionForm } from "@/components/action-form";
import { Alert, Field, inputClass } from "@/components/ui";

export const metadata: Metadata = { title: "Set a new password" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-2xl border border-navy-100 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-xl font-bold">Set a new password</h1>
        {!token ? (
          <div className="mt-4 space-y-4">
            <Alert tone="error">This page needs a reset link from your email.</Alert>
            <Link href="/forgot-password" className="text-sm font-semibold text-electric-700 hover:underline">
              Request a new link
            </Link>
          </div>
        ) : (
          <>
            <p className="mt-2 text-sm text-navy-600">Choose a password of at least 8 characters.</p>
            <div className="mt-5">
              <ActionForm action={resetPasswordAction} submitLabel="Save new password" pendingLabel="Saving…">
                <input type="hidden" name="token" value={token} />
                <Field label="New password" htmlFor="password">
                  <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className={inputClass} />
                </Field>
                <Field label="Confirm new password" htmlFor="confirm">
                  <input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required className={inputClass} />
                </Field>
              </ActionForm>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
