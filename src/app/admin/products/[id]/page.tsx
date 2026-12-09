import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime, formatMoney } from "@/lib/money";
import { adjustStockAction } from "@/lib/actions/admin-catalog";
import { ProductForm } from "@/components/admin/catalog-forms";
import { ActionForm } from "@/components/action-form";
import { Card, Field, inputClass } from "@/components/ui";

export const metadata: Metadata = { title: "Edit product" };
export const dynamic = "force-dynamic";

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const productId = Number(id);
  if (!Number.isInteger(productId)) notFound();
  const db = getDb();
  const product = db.prepare("SELECT * FROM products WHERE id = ? AND deleted_at IS NULL").get(productId) as
    | {
        id: number;
        name: string;
        sku: string;
        brand: string | null;
        category_id: number | null;
        description: string | null;
        specs: string | null;
        price_pesewas: number;
        discount_pesewas: number;
        stock: number;
        low_stock_threshold: number;
        image_url: string | null;
        featured: number;
        delivery_available: number;
        collection_available: number;
        active: number;
      }
    | undefined;
  if (!product) notFound();

  const categories = db.prepare("SELECT id, name FROM product_categories ORDER BY sort_order").all() as Array<{ id: number; name: string }>;
  const movements = db
    .prepare("SELECT * FROM inventory_movements WHERE product_id = ? ORDER BY id DESC LIMIT 20")
    .all(productId) as Array<{ id: number; change: number; reason: string; note: string | null; created_at: string }>;

  return (
    <div className="max-w-4xl">
      <Link href="/admin/products" className="text-sm font-semibold text-electric-700 hover:underline">← Products</Link>
      <div className="mt-3 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Card className="p-5">
          <h1 className="text-lg font-bold">Edit product</h1>
          <p className="text-sm text-navy-500">{product.sku}</p>
          <div className="mt-4"><ProductForm categories={categories} product={product} /></div>
        </Card>

        <div className="space-y-4">
          <Card className="p-4">
            <h2 className="text-base font-bold">Stock adjustment</h2>
            <p className="mt-1 text-sm text-navy-600">Current stock: <span className="font-bold">{product.stock}</span></p>
            <div className="mt-3">
              <ActionForm action={adjustStockAction} submitLabel="Apply adjustment" variant="outline">
                <input type="hidden" name="id" value={product.id} />
                <Field label="Change" htmlFor="change" hint="Use a negative number to remove stock, e.g. -2 for damage.">
                  <input id="change" name="change" type="number" required className={inputClass} />
                </Field>
                <Field label="Reason" htmlFor="note"><input id="note" name="note" required placeholder="e.g. New delivery received" className={inputClass} /></Field>
              </ActionForm>
            </div>
          </Card>

          <Card className="p-4">
            <h2 className="text-base font-bold">Stock history</h2>
            {movements.length === 0 ? <p className="mt-2 text-sm text-navy-500">No movements recorded.</p> : (
              <ul className="mt-2 space-y-2 text-xs">
                {movements.map((m) => (
                  <li key={m.id} className="flex items-start justify-between gap-2 border-b border-navy-100 pb-1.5">
                    <div>
                      <p className="font-semibold text-navy-800">{m.reason}{m.note ? ` · ${m.note}` : ""}</p>
                      <p className="text-navy-400">{formatDateTime(m.created_at)}</p>
                    </div>
                    <span className={`font-bold ${m.change < 0 ? "text-red-600" : "text-emerald-700"}`}>{m.change > 0 ? "+" : ""}{m.change}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-xs text-navy-400">Price: {formatMoney(product.price_pesewas)}</p>
          </Card>
        </div>
      </div>
    </div>
  );
}
