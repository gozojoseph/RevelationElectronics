import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ServiceForm } from "@/components/admin/catalog-forms";
import { Card } from "@/components/ui";

export const metadata: Metadata = { title: "Edit service" };
export const dynamic = "force-dynamic";

export default async function EditServicePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const serviceId = Number(id);
  if (!Number.isInteger(serviceId)) notFound();
  const db = getDb();
  const service = db.prepare("SELECT * FROM services WHERE id = ? AND deleted_at IS NULL").get(serviceId) as
    | {
        id: number;
        name: string;
        summary: string | null;
        description: string | null;
        category_id: number | null;
        price_pesewas: number;
        pricing_type: string;
        duration_minutes: number;
        service_area: string | null;
        image_url: string | null;
        allow_online_payment: number;
        allow_pay_after: number;
        featured: number;
        active: number;
      }
    | undefined;
  if (!service) notFound();
  const categories = db.prepare("SELECT id, name FROM service_categories ORDER BY sort_order").all() as Array<{ id: number; name: string }>;

  return (
    <div className="max-w-2xl">
      <Link href="/admin/services" className="text-sm font-semibold text-electric-700 hover:underline">← Services</Link>
      <Card className="mt-3 p-5">
        <h1 className="text-lg font-bold">Edit service</h1>
        <p className="text-sm text-navy-500">{service.name}</p>
        <div className="mt-4"><ServiceForm categories={categories} service={service} /></div>
      </Card>
    </div>
  );
}
