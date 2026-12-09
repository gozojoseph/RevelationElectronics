import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatMoney, productPriceCents } from "@/lib/money";
import { deleteProductAction, saveProductCategoryAction, toggleProductAction } from "@/lib/actions/admin-catalog";
import { ActionForm } from "@/components/action-form";
import { ButtonLink, Card, Field, StatusBadge, inputClass } from "@/components/ui";

export const metadata: Metadata = { title: "Products" };
export const dynamic = "force-dynamic";

export default async function AdminProductsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const { q } = await searchParams;
  const db = getDb();
  const products = db
    .prepare(
      `SELECT p.*, c.name AS category FROM products p LEFT JOIN product_categories c ON c.id = p.category_id
       WHERE p.deleted_at IS NULL ${q ? "AND (p.name LIKE ? OR p.sku LIKE ?)" : ""}
       ORDER BY p.id DESC`
    )
    .all(...(q ? [`%${q}%`, `%${q}%`] : [])) as Array<{
    id: number;
    name: string;
    sku: string;
    category: string | null;
    price_pesewas: number;
    discount_pesewas: number;
    stock: number;
    low_stock_threshold: number;
    active: number;
    featured: number;
  }>;
  const categories = db.prepare("SELECT * FROM product_categories ORDER BY sort_order, name").all() as Array<{ id: number; name: string }>;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Products and stock</h1>
          <p className="text-sm text-navy-500">{products.length} products. Stock changes are recorded in the audit trail.</p>
        </div>
        <ButtonLink href="/admin/products/new" variant="electric">Add product</ButtonLink>
      </div>

      <form action="/admin/products" className="mt-4 flex gap-2">
        <input name="q" defaultValue={q ?? ""} placeholder="Search product name or SKU" className={`${inputClass} sm:w-80`} />
        <button type="submit" className="rounded-lg bg-navy-900 px-3 py-2 text-sm font-semibold text-white">Search</button>
      </form>

      <div className="mt-4 space-y-2">
        {products.map((p) => {
          const price = productPriceCents(p);
          const low = p.stock <= p.low_stock_threshold;
          return (
            <Card key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="text-sm font-semibold text-navy-900">{p.name}</p>
                <p className="text-xs text-navy-500">{p.sku} · {p.category ?? "No category"} · {formatMoney(price)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${low ? "bg-red-50 text-red-700" : "bg-navy-50 text-navy-600"}`}>
                  {p.stock} in stock
                </span>
                <StatusBadge status={p.active ? "active" : "hidden"} />
                <Link href={`/admin/products/${p.id}`} className="rounded-md border border-navy-200 px-2.5 py-1.5 text-xs font-semibold text-navy-700 hover:bg-navy-50">Edit</Link>
                <form action={toggleProductAction}>
                  <input type="hidden" name="id" value={p.id} />
                  <button type="submit" className="rounded-md border border-navy-200 px-2.5 py-1.5 text-xs font-semibold text-navy-700 hover:bg-navy-50">
                    {p.active ? "Hide" : "Publish"}
                  </button>
                </form>
                <form action={deleteProductAction}>
                  <input type="hidden" name="id" value={p.id} />
                  <button type="submit" className="rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50">Delete</button>
                </form>
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="mt-6 p-4">
        <h2 className="text-base font-bold">Product categories</h2>
        <ul className="mt-2 flex flex-wrap gap-1.5 text-xs">
          {categories.map((c) => (
            <li key={c.id} className="rounded-full border border-navy-200 bg-white px-2.5 py-1 font-medium text-navy-700">{c.name}</li>
          ))}
        </ul>
        <div className="mt-3 max-w-sm">
          <ActionForm action={saveProductCategoryAction} submitLabel="Add category" variant="outline">
            <Field label="New category" htmlFor="name"><input id="name" name="name" required className={inputClass} /></Field>
          </ActionForm>
        </div>
      </Card>
    </div>
  );
}
