import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { startConversationAction } from "@/lib/actions/messages";
import { ActionForm } from "@/components/action-form";
import { Card, Field, inputClass } from "@/components/ui";

export const metadata: Metadata = { title: "New message" };
export const dynamic = "force-dynamic";

export default async function NewMessagePage({ searchParams }: { searchParams: Promise<{ subject?: string }> }) {
  await requireUser("/account/messages/new");
  const { subject } = await searchParams;

  return (
    <div className="max-w-xl">
      <Link href="/account/messages" className="text-sm font-semibold text-electric-700 hover:underline">← Messages</Link>
      <Card className="mt-3 p-5 sm:p-6">
        <h2 className="text-xl font-bold">Start a conversation</h2>
        <p className="mt-1 text-sm text-navy-500">Our team replies during business hours. Replies also appear in your notifications.</p>
        <div className="mt-5">
          <ActionForm action={startConversationAction} submitLabel="Send message" pendingLabel="Sending…">
            <Field label="Subject" htmlFor="subject">
              <input id="subject" name="subject" defaultValue={subject ?? ""} maxLength={150} required className={inputClass} />
            </Field>
            <Field label="Message" htmlFor="body">
              <textarea id="body" name="body" rows={6} required maxLength={2000} className={inputClass} />
            </Field>
          </ActionForm>
        </div>
      </Card>
    </div>
  );
}
