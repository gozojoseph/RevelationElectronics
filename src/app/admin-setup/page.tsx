import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { createFirstAdminAction } from "@/lib/actions/admin";
import { ActionForm } from "@/components/action-form";
import { Alert, Card, Field, inputClass } from "@/components/ui";

export const metadata: Metadata = { title: "Administrator setup" };
export const dynamic = "force-dynamic";

export default async function AdminSetupPage() {
  const db = getDb();
  const admins = (db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'admin'").get() as { c: number }).c;
  const user = await getCurrentUser();
  if (admins > 0) {
    if (user?.role === "admin") redirect("/admin");
    redirect("/login?next=%2Fadmin");
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-14">
      <Card className="p-6 sm:p-8">
        <h1 className="text-xl font-bold">Create the administrator account</h1>
        <p className="mt-2 text-sm text-navy-600">
          This page works only once, while no administrator exists. After the first administrator is created, this page
          stops working and administrators log in normally.
        </p>
        <div className="mt-4">
          <Alert tone="warning">
            Use a strong, unique password. There is no public administrator registration.
          </Alert>
        </div>
        <div className="mt-5">
          <ActionForm action={createFirstAdminAction} submitLabel="Create administrator" pendingLabel="Creating…">
            <Field label="Your name" htmlFor="name"><input id="name" name="name" required className={inputClass} /></Field>
            <Field label="Email address" htmlFor="email"><input id="email" name="email" type="email" required className={inputClass} /></Field>
            <Field label="Password" htmlFor="password" hint="At least 10 characters.">
              <input id="password" name="password" type="password" minLength={10} required autoComplete="new-password" className={inputClass} />
            </Field>
          </ActionForm>
        </div>
        <p className="mt-4 text-xs text-navy-500">
          Alternatively, set <code>ADMIN_EMAIL</code> and <code>ADMIN_PASSWORD</code> in the server environment before the
          first start. <Link href="/login" className="font-semibold text-electric-700 hover:underline">Go to login</Link>
        </p>
      </Card>
    </div>
  );
}
