import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ServiceForm } from "@/components/admin/catalog-forms";
import { Card } from "@/components/ui";

export const metadata: Metadata = { title: "New service" };
export const dynamic = "force-dynamic";

export default async function NewServicePage() {
  await requireAdmin();
  const categories = getDb().prepare("SELECT id, name FROM service_categories WHERE active = 1 ORDER BY sort_order").all() as Array<{
    id: number;
    name: string;
  }>;
  return (
    <div className="max-w-2xl">
      <Link href="/admin/services" className="text-sm font-semibold text-electric-700 hover:underline">← Services</Link>
      <Card className="mt-3 p-5">
        <h1 className="text-lg font-bold">Add a service</h1>
        <div className="mt-4"><ServiceForm categories={categories} /></div>
      </Card>
    </div>
  );
}
