import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/lib/db";
import { ProductCard, type ProductCardData } from "@/components/product-card";
import { EmptyState, inputClass } from "@/components/ui";
import { Reveal } from "@/components/reveal";

export const metadata: Metadata = {
  title: "Shop appliances",
  description: "Buy refrigerators, televisions, air conditioners, generators, inverters and electrical accessories.",
};

export const dynamic = "force-dynamic";

const SORTS: Record<string, string> = {
  newest: "p.id DESC",
  "price-asc": "COALESCE(NULLIF(p.discount_pesewas,0), p.price_pesewas) ASC",
  "price-desc": "COALESCE(NULLIF(p.discount_pesewas,0), p.price_pesewas) DESC",
  name: "p.name ASC",
};

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; sort?: string; min?: string; max?: string; page?: string }>;
}) {
  const params = await searchParams;
  const db = getDb();
  const categories = db
    .prepare("SELECT * FROM product_categories WHERE active = 1 ORDER BY sort_order, name")
    .all() as Array<{ id: number; name: string; slug: string }>;

  const where: string[] = ["p.active = 1", "p.deleted_at IS NULL"];
  const args: Array<string | number> = [];
  if (params.q) {
    where.push("(p.name LIKE ? OR p.brand LIKE ? OR p.sku LIKE ?)");
    const like = `%${params.q.replace(/[%_]/g, "")}%`;
    args.push(like, like, like);
  }
  const category = categories.find((c) => c.slug === params.category);
  if (category) {
    where.push("p.category_id = ?");
    args.push(category.id);
  }
  const min = Number(params.min);
  const max = Number(params.max);
  if (Number.isFinite(min) && min > 0) {
    where.push("COALESCE(NULLIF(p.discount_pesewas,0), p.price_pesewas) >= ?");
    args.push(Math.round(min * 100));
  }
  if (Number.isFinite(max) && max > 0) {
    where.push("COALESCE(NULLIF(p.discount_pesewas,0), p.price_pesewas) <= ?");
    args.push(Math.round(max * 100));
  }

  const sort = SORTS[params.sort ?? ""] ?? "p.featured DESC, p.id DESC";
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = 12;
  const whereSql = where.join(" AND ");
  const total = (
    db.prepare(`SELECT COUNT(*) AS c FROM products p WHERE ${whereSql}`).get(...args) as { c: number }
  ).c;
  const products = db
    .prepare(
      `SELECT p.id, p.name, p.slug, p.brand, p.price_pesewas, p.discount_pesewas, p.stock, p.image_url
       FROM products p WHERE ${whereSql} ORDER BY ${sort} LIMIT ? OFFSET ?`
    )
    .all(...args, pageSize, (page - 1) * pageSize) as ProductCardData[];

  const pages = Math.max(1, Math.ceil(total / pageSize));
  const makeHref = (overrides: Record<string, string | number | undefined>) => {
    const query = new URLSearchParams();
    const merged = { ...params, ...overrides };
    for (const [key, value] of Object.entries(merged)) {
      if (value !== undefined && value !== "" && key !== "page") query.set(key, String(value));
    }
    if (overrides.page) query.set("page", String(overrides.page));
    return `/shop?${query.toString()}`;
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <p className="text-xs font-bold tracking-[0.18em] text-electric-700 uppercase">Shop</p>
      <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Electrical appliances and accessories</h1>
      <p className="mt-3 max-w-2xl text-[15px] text-navy-600">
        Order online and pay with Mobile Money or card. Choose home delivery or collect from the shop.
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="space-y-6">
          <form action="/shop" className="space-y-3 rounded-xl border border-navy-100 bg-white p-4">
            <label className="block text-sm font-semibold text-navy-800" htmlFor="q">Search products</label>
            <input id="q" name="q" defaultValue={params.q ?? ""} placeholder="Name, brand or SKU" className={inputClass} />
            {params.category ? <input type="hidden" name="category" value={params.category} /> : null}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs text-navy-500" htmlFor="min">Min (GHS)</label>
                <input id="min" name="min" inputMode="numeric" defaultValue={params.min ?? ""} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs text-navy-500" htmlFor="max">Max (GHS)</label>
                <input id="max" name="max" inputMode="numeric" defaultValue={params.max ?? ""} className={inputClass} />
              </div>
            </div>
            <button type="submit" className="w-full rounded-lg bg-navy-900 px-3 py-2 text-sm font-semibold text-white hover:bg-navy-800">
              Apply filters
            </button>
            <Link href="/shop" className="block text-center text-xs font-semibold text-electric-700 hover:underline">
              Clear all filters
            </Link>
          </form>

          <div className="rounded-xl border border-navy-100 bg-white p-4">
            <h2 className="text-sm font-bold tracking-wide text-navy-500 uppercase">Categories</h2>
            <ul className="mt-2 space-y-1 text-sm">
              <li>
                <Link
                  href={makeHref({ category: undefined })}
                  className={`block rounded px-2 py-1.5 ${!category ? "bg-navy-50 font-semibold text-navy-900" : "text-navy-700 hover:bg-navy-50"}`}
                >
                  All products
                </Link>
              </li>
              {categories.map((c) => (
                <li key={c.id}>
                  <Link
                    href={makeHref({ category: c.slug })}
                    className={`block rounded px-2 py-1.5 ${
                      category?.id === c.id ? "bg-navy-50 font-semibold text-navy-900" : "text-navy-700 hover:bg-navy-50"
                    }`}
                  >
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-navy-600">
              {total} product{total === 1 ? "" : "s"}
              {category ? ` in ${category.name}` : ""}
              {params.q ? ` for “${params.q}”` : ""}
            </p>
            <div className="flex flex-wrap gap-1.5 text-xs">
              {[
                ["newest", "Newest"],
                ["price-asc", "Price: low to high"],
                ["price-desc", "Price: high to low"],
                ["name", "Name"],
              ].map(([value, label]) => (
                <Link
                  key={value}
                  href={makeHref({ sort: value })}
                  className={`rounded-full border px-3 py-1.5 font-semibold ${
                    params.sort === value ? "border-navy-900 bg-navy-900 text-white" : "border-navy-200 bg-white text-navy-700"
                  }`}
                >
                  {label}
                </Link>
              ))}
            </div>
          </div>

          {products.length === 0 ? (
            <EmptyState
              title="No products match these filters"
              description="Try a different search, price range or category."
              action={<Link href="/shop" className="text-sm font-semibold text-electric-700 hover:underline">Clear filters</Link>}
            />
          ) : (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
              {products.map((product, index) => (
                <Reveal key={product.id} className="h-full [&>*]:h-full" delay={(index % 3) * 80}>
                  <ProductCard product={product} />
                </Reveal>
              ))}
            </div>
          )}

          {total > 0 ? (
            <p className="mt-4 text-xs text-navy-500">
              Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}. All prices are in Ghana Cedis.
            </p>
          ) : null}

          {pages > 1 ? (
            <nav className="mt-6 flex items-center justify-center gap-2" aria-label="Pages">
              {Array.from({ length: pages }).map((_, i) => (
                <Link
                  key={i}
                  href={makeHref({ page: i + 1 })}
                  className={`rounded-md border px-3 py-1.5 text-sm ${
                    page === i + 1 ? "border-navy-900 bg-navy-900 text-white" : "border-navy-200 bg-white text-navy-700"
                  }`}
                >
                  {i + 1}
                </Link>
              ))}
            </nav>
          ) : null}
        </div>
      </div>
    </div>
  );
}
