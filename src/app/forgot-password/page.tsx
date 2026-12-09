import type { Metadata } from "next";
import Link from "next/link";
import { forgotPasswordAction } from "@/lib/actions/auth";
import { ActionForm } from "@/components/action-form";
import { Field, inputClass } from "@/components/ui";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-2xl border border-navy-100 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-xl font-bold">Reset your password</h1>
        <p className="mt-2 text-sm text-navy-600">
          Enter the email on your account. We will send a reset link that works for one hour.
        </p>
        <div className="mt-5">
          <ActionForm action={forgotPasswordAction} submitLabel="Send reset link" pendingLabel="Sending…">
            <Field label="Email address" htmlFor="email">
              <input id="email" name="email" type="email" autoComplete="email" required className={inputClass} />
            </Field>
          </ActionForm>
        </div>
        <p className="mt-4 text-sm text-navy-500">
          <Link href="/login" className="font-semibold text-electric-700 hover:underline">
            Back to login
          </Link>
        </p>
      </div>
    </div>
  );
}
