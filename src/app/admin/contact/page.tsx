import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime } from "@/lib/money";
import { updateContactStatusAction } from "@/lib/actions/admin";
import { Card, EmptyState, StatusBadge } from "@/components/ui";

export const metadata: Metadata = { title: "Contact messages" };
export const dynamic = "force-dynamic";

export default async function AdminContactPage() {
  await requireAdmin();
  const submissions = getDb()
    .prepare("SELECT * FROM contact_submissions ORDER BY CASE status WHEN 'new' THEN 0 ELSE 1 END, id DESC LIMIT 200")
    .all() as Array<{
    id: number;
    name: string;
    email: string;
    phone: string | null;
    subject: string | null;
    message: string;
    status: string;
    created_at: string;
  }>;

  return (
    <div>
      <h1 className="text-xl font-bold">Contact messages</h1>
      <p className="text-sm text-navy-500">Messages from the public contact form.</p>

      {submissions.length === 0 ? (
        <div className="mt-6"><EmptyState title="No messages" description="Messages from the contact form will appear here." /></div>
      ) : (
        <ul className="mt-4 space-y-3">
          {submissions.map((s) => (
            <li key={s.id}>
              <Card className={`p-4 ${s.status === "new" ? "border-l-4 border-l-gold-400" : ""}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-navy-900">{s.subject || "No subject"}</p>
                    <p className="text-xs text-navy-500">{s.name} · <a href={`mailto:${s.email}`} className="text-electric-700 hover:underline">{s.email}</a>{s.phone ? ` · ${s.phone}` : ""}</p>
                  </div>
                  <StatusBadge status={s.status} />
                </div>
                <p className="mt-2 whitespace-pre-line text-sm text-navy-700">{s.message}</p>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-navy-400">
                  <span>{formatDateTime(s.created_at)}</span>
                  {s.status !== "read" ? (
                    <form action={updateContactStatusAction}>
                      <input type="hidden" name="id" value={s.id} />
                      <input type="hidden" name="status" value="read" />
                      <button type="submit" className="font-semibold text-navy-600 hover:underline">Mark read</button>
                    </form>
                  ) : null}
                  {s.status !== "closed" ? (
                    <form action={updateContactStatusAction}>
                      <input type="hidden" name="id" value={s.id} />
                      <input type="hidden" name="status" value="closed" />
                      <button type="submit" className="font-semibold text-navy-600 hover:underline">Close</button>
                    </form>
                  ) : null}
                  <a href={`mailto:${s.email}?subject=${encodeURIComponent(`Re: ${s.subject ?? "Your message"}`)}`} className="font-semibold text-electric-700 hover:underline">Reply by email</a>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
