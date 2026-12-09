import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { deleteServiceAction, saveServiceCategoryAction, toggleServiceAction } from "@/lib/actions/admin-catalog";
import { ActionForm } from "@/components/action-form";
import { ButtonLink, Card, Field, StatusBadge, inputClass } from "@/components/ui";

export const metadata: Metadata = { title: "Services" };
export const dynamic = "force-dynamic";

export default async function AdminServicesPage() {
  await requireAdmin();
  const db = getDb();
  const services = db
    .prepare(
      `SELECT s.*, c.name AS category FROM services s LEFT JOIN service_categories c ON c.id = s.category_id
       WHERE s.deleted_at IS NULL ORDER BY s.active DESC, s.id DESC`
    )
    .all() as Array<{
    id: number;
    name: string;
    category: string | null;
    price_pesewas: number;
    pricing_type: string;
    active: number;
    featured: number;
    price_label?: string;
  }>;
  const categories = db.prepare("SELECT * FROM service_categories ORDER BY sort_order, name").all() as Array<{
    id: number;
    name: string;
    active: number;
  }>;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Services</h1>
          <p className="text-sm text-navy-500">{services.length} services. Changes appear on the public site at once.</p>
        </div>
        <ButtonLink href="/admin/services/new" variant="electric">Add service</ButtonLink>
      </div>

      <div className="mt-4 space-y-2">
        {services.map((s) => (
          <Card key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <p className="text-sm font-semibold text-navy-900">{s.name}</p>
              <p className="text-xs text-navy-500">
                {s.category ?? "No category"} · {s.pricing_type === "quote" ? "Quote" : formatMoney(s.price_pesewas)} ·{" "}
                {s.active ? "Active" : "Inactive"} {s.featured ? "· Featured" : ""}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={s.active ? "active" : "hidden"} />
              <Link href={`/admin/services/${s.id}`} className="rounded-md border border-navy-200 px-2.5 py-1.5 text-xs font-semibold text-navy-700 hover:bg-navy-50">Edit</Link>
              <form action={toggleServiceAction}>
                <input type="hidden" name="id" value={s.id} />
                <button type="submit" className="rounded-md border border-navy-200 px-2.5 py-1.5 text-xs font-semibold text-navy-700 hover:bg-navy-50">
                  {s.active ? "Deactivate" : "Activate"}
                </button>
              </form>
              <form action={deleteServiceAction}>
                <input type="hidden" name="id" value={s.id} />
                <button type="submit" className="rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50">Delete</button>
              </form>
            </div>
          </Card>
        ))}
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <h2 className="text-base font-bold">Service categories</h2>
          <ul className="mt-2 flex flex-wrap gap-1.5 text-xs">
            {categories.map((c) => (
              <li key={c.id} className="rounded-full border border-navy-200 bg-white px-2.5 py-1 font-medium text-navy-700">{c.name}</li>
            ))}
          </ul>
          <div className="mt-3">
            <ActionForm action={saveServiceCategoryAction} submitLabel="Add category" variant="outline">
              <Field label="New category name" htmlFor="name"><input id="name" name="name" required className={inputClass} /></Field>
              <Field label="Description (optional)" htmlFor="description"><input id="description" name="description" className={inputClass} /></Field>
            </ActionForm>
          </div>
        </Card>
        <Card className="p-4 text-sm text-navy-600">
          <h2 className="text-base font-bold text-navy-900">How services appear</h2>
          <p className="mt-2">Deleted services are hidden from customers but kept in the database so old bookings still show their service name.</p>
          <p className="mt-2">Online payment is only offered when the service has a price. Quote-only services can only be paid after service.</p>
        </Card>
      </div>
    </div>
  );
}
