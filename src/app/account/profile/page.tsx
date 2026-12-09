import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/money";
import { updateProfileAction } from "@/lib/actions/auth";
import { ActionForm } from "@/components/action-form";
import { Card, Field, inputClass } from "@/components/ui";

export const metadata: Metadata = { title: "My profile" };
export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await requireUser("/account/profile");
  const row = getDb().prepare("SELECT created_at FROM users WHERE id = ?").get(user.id) as { created_at: string };

  return (
    <div className="max-w-2xl space-y-4">
      <h2 className="text-xl font-bold">My profile</h2>
      <Card className="p-5 sm:p-6">
        <ActionForm action={updateProfileAction} submitLabel="Save changes" pendingLabel="Saving…">
          <Field label="Full name" htmlFor="name">
            <input id="name" name="name" defaultValue={user.name} required className={inputClass} />
          </Field>
          <Field label="Phone number" htmlFor="phone">
            <input id="phone" name="phone" type="tel" defaultValue={user.phone ?? ""} className={inputClass} />
          </Field>
          <Field label="Email address" htmlFor="email" hint="This is your login email. Contact us to change it.">
            <input id="email" type="email" defaultValue={user.email} disabled className={`${inputClass} bg-navy-50 text-navy-500`} />
          </Field>
        </ActionForm>
      </Card>
      <Card className="p-5 text-sm text-navy-600">
        Customer since {formatDate(row.created_at)}.{" "}
        <Link href="/account/settings" className="font-semibold text-electric-700 hover:underline">Change your password</Link>
      </Card>
    </div>
  );
}
