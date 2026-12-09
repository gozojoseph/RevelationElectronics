import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ProductForm } from "@/components/admin/catalog-forms";
import { Card } from "@/components/ui";

export const metadata: Metadata = { title: "New product" };
export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  await requireAdmin();
  const categories = getDb().prepare("SELECT id, name FROM product_categories WHERE active = 1 ORDER BY sort_order").all() as Array<{ id: number; name: string }>;
  return (
    <div className="max-w-2xl">
      <Link href="/admin/products" className="text-sm font-semibold text-electric-700 hover:underline">← Products</Link>
      <Card className="mt-3 p-5">
        <h1 className="text-lg font-bold">Add a product</h1>
        <div className="mt-4"><ProductForm categories={categories} /></div>
      </Card>
    </div>
  );
}
