import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { changePasswordAction } from "@/lib/actions/auth";
import { logoutAction } from "@/lib/actions/auth";
import { ActionForm } from "@/components/action-form";
import { PushToggle } from "@/components/pwa";
import { Card, Field, inputClass } from "@/components/ui";

export const metadata: Metadata = { title: "Account settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  await requireUser("/account/settings");
  const pushConfigured = Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);

  return (
    <div className="max-w-2xl space-y-4">
      <h2 className="text-xl font-bold">Account settings</h2>

      <Card className="p-5 sm:p-6">
        <h3 className="text-base font-bold">Change password</h3>
        <p className="mt-1 text-sm text-navy-500">Use at least 8 characters. Other devices stay logged in.</p>
        <div className="mt-4">
          <ActionForm action={changePasswordAction} submitLabel="Update password" pendingLabel="Saving…">
            <Field label="Current password" htmlFor="current">
              <input id="current" name="current" type="password" autoComplete="current-password" required className={inputClass} />
            </Field>
            <Field label="New password" htmlFor="password">
              <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className={inputClass} />
            </Field>
            <Field label="Confirm new password" htmlFor="confirm">
              <input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required className={inputClass} />
            </Field>
          </ActionForm>
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <h3 className="text-base font-bold">Browser notifications</h3>
        <p className="mt-1 text-sm text-navy-500">
          In-app notifications always work. Browser push needs your permission and a supported browser.
        </p>
        <div className="mt-3">
          <PushToggle configured={pushConfigured} />
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <h3 className="text-base font-bold">Session</h3>
        <p className="mt-1 text-sm text-navy-500">Log out on this device. Your account and records are kept.</p>
        <form action={logoutAction} className="mt-3">
          <button type="submit" className="rounded-lg border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50">
            Log out
          </button>
        </form>
      </Card>
    </div>
  );
}
