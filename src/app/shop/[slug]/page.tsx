import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db";
import { formatMoney, productPriceCents } from "@/lib/money";
import { getCurrentUser } from "@/lib/auth";
import { toggleWishlistAction, submitReviewAction } from "@/lib/actions/shop";
import { AddToCart } from "@/components/add-to-cart";
import { ProductCard, type ProductCardData } from "@/components/product-card";
import { ActionForm } from "@/components/action-form";
import { Card, Field, Stars, buttonStyles, inputClass } from "@/components/ui";
import { Icon } from "@/components/icons";

export const dynamic = "force-dynamic";

type ProductRow = {
  id: number;
  name: string;
  slug: string;
  sku: string;
  brand: string | null;
  description: string | null;
  specs: string | null;
  price_pesewas: number;
  discount_pesewas: number;
  stock: number;
  image_url: string | null;
  delivery_available: number;
  collection_available: number;
  category_name: string | null;
  category_slug: string | null;
  category_id: number | null;
};

async function load(slug: string) {
  return getDb()
    .prepare(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p LEFT JOIN product_categories c ON c.id = p.category_id
       WHERE p.slug = ? AND p.active = 1 AND p.deleted_at IS NULL`
    )
    .get(slug) as ProductRow | undefined;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await load(slug);
  if (!product) return { title: "Product not found" };
  return { title: product.name, description: product.description ?? undefined };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await load(slug);
  if (!product) notFound();
  const db = getDb();
  const user = await getCurrentUser();

  const gallery = db
    .prepare("SELECT url FROM product_images WHERE product_id = ? ORDER BY sort_order")
    .all(product.id) as Array<{ url: string }>;
  const images = [product.image_url, ...gallery.map((g) => g.url)].filter(Boolean) as string[];

  const price = productPriceCents(product);
  const onSale = product.discount_pesewas > 0 && product.discount_pesewas < product.price_pesewas;

  const reviews = db
    .prepare(
      `SELECT r.rating, r.title, r.body, r.admin_response, r.created_at, u.name AS customer
       FROM reviews r JOIN users u ON u.id = r.user_id
       WHERE r.product_id = ? AND r.status = 'approved' ORDER BY r.created_at DESC`
    )
    .all(product.id) as Array<{ rating: number; title: string | null; body: string; admin_response: string | null; created_at: string; customer: string }>;

  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;

  let canReview = false;
  let existingReview = false;
  let inWishlist = false;
  if (user) {
    canReview = Boolean(
      db
        .prepare(
          `SELECT oi.id FROM order_items oi JOIN orders o ON o.id = oi.order_id
           WHERE oi.product_id = ? AND o.user_id = ? AND o.status = 'completed' LIMIT 1`
        )
        .get(product.id, user.id)
    );
    existingReview = Boolean(
      db.prepare("SELECT id FROM reviews WHERE user_id = ? AND product_id = ?").get(user.id, product.id)
    );
    inWishlist = Boolean(
      db.prepare("SELECT id FROM wishlists WHERE user_id = ? AND product_id = ?").get(user.id, product.id)
    );
  }

  const related = db
    .prepare(
      `SELECT id, name, slug, brand, price_pesewas, discount_pesewas, stock, image_url FROM products
       WHERE active = 1 AND deleted_at IS NULL AND id != ? AND category_id = ? LIMIT 4`
    )
    .all(product.id, product.category_id ?? -1) as ProductCardData[];

  const specs = (product.specs ?? "").split("|").map((s) => s.trim()).filter(Boolean);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <nav className="text-sm text-navy-500" aria-label="Breadcrumb">
        <Link href="/shop" className="hover:underline">Shop</Link>
        {product.category_slug ? (
          <>
            <span className="mx-2">/</span>
            <Link href={`/shop?category=${product.category_slug}`} className="hover:underline">{product.category_name}</Link>
          </>
        ) : null}
        <span className="mx-2">/</span>
        <span className="text-navy-800">{product.name}</span>
      </nav>

      <div className="mt-5 grid gap-8 lg:grid-cols-2">
        <div>
          <div className="relative aspect-4/3 w-full overflow-hidden rounded-2xl border border-navy-100 bg-white">
            {images[0] ? (
              <Image src={images[0]} alt={product.name} fill priority sizes="(max-width: 1024px) 100vw, 560px" className="object-cover" />
            ) : (
              <span className="flex h-full items-center justify-center text-navy-300"><Icon name="box" className="h-12 w-12" /></span>
            )}
          </div>
          {images.length > 1 ? (
            <div className="mt-3 flex gap-2 overflow-x-auto">
              {images.map((src) => (
                <div key={src} className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-navy-100">
                  <Image src={src} alt={product.name} fill sizes="80px" className="object-cover" />
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <div>
          {product.brand ? <p className="text-xs font-bold tracking-wide text-electric-700 uppercase">{product.brand}</p> : null}
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{product.name}</h1>
          <div className="mt-2 flex items-center gap-3">
            {reviews.length > 0 ? (
              <>
                <Stars rating={Math.round(avg)} />
                <span className="text-sm text-navy-600">{avg.toFixed(1)} ({reviews.length})</span>
              </>
            ) : (
              <span className="text-sm text-navy-500">No reviews yet</span>
            )}
          </div>

          <div className="mt-4 flex items-baseline gap-3">
            <span className="text-2xl font-bold text-navy-950">{formatMoney(price)}</span>
            {onSale ? (
              <>
                <span className="text-base text-navy-400 line-through">{formatMoney(product.price_pesewas)}</span>
                <span className="rounded-full bg-gold-100 px-2 py-0.5 text-xs font-bold text-gold-800">
                  Save {formatMoney(product.price_pesewas - product.discount_pesewas)}
                </span>
              </>
            ) : null}
          </div>

          <p className="mt-1 text-sm text-navy-500">
            {product.stock > 0 ? `${product.stock} in stock · SKU ${product.sku}` : `Out of stock · SKU ${product.sku}`}
          </p>

          <p className="mt-4 text-[15px] leading-relaxed text-navy-700">{product.description}</p>

          <div className="mt-5">
            <AddToCart productId={product.id} stock={product.stock} />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <form action={toggleWishlistAction}>
              <input type="hidden" name="productId" value={product.id} />
              <input type="hidden" name="back" value={`/shop/${product.slug}`} />
              <button type="submit" className={buttonStyles.outline}>
                <Icon name="heart" className="h-4 w-4" />
                {inWishlist ? "Saved to wishlist" : "Save for later"}
              </button>
            </form>
            <Link href="/contact" className="text-sm font-semibold text-electric-700 hover:underline">
              Ask a question about this product
            </Link>
          </div>

          <div className="mt-5 grid gap-2 rounded-xl bg-navy-50 p-4 text-sm text-navy-700">
            <p className="flex items-start gap-2">
              <Icon name="truck" className="mt-0.5 h-4 w-4 shrink-0 text-electric-700" />
              {product.delivery_available ? "Home delivery available. Delivery fee is shown at checkout." : "Collection only from the shop."}
            </p>
            {product.collection_available ? (
              <p className="flex items-start gap-2">
                <Icon name="pin" className="mt-0.5 h-4 w-4 shrink-0 text-electric-700" />
                Free collection from our shop.
              </p>
            ) : null}
          </div>

          {specs.length > 0 ? (
            <div className="mt-5">
              <h2 className="text-sm font-bold tracking-wide text-navy-500 uppercase">Specifications</h2>
              <dl className="mt-2 divide-y divide-navy-100 rounded-xl border border-navy-100 bg-white text-sm">
                {specs.map((spec) => {
                  const [key, ...rest] = spec.split(":");
                  return (
                    <div key={spec} className="flex justify-between gap-4 px-4 py-2.5">
                      <dt className="text-navy-500">{key.trim()}</dt>
                      <dd className="text-right font-medium text-navy-900">{rest.join(":").trim() || "—"}</dd>
                    </div>
                  );
                })}
              </dl>
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-6">
          <h2 className="text-lg font-bold">Customer reviews</h2>
          {reviews.length === 0 ? (
            <p className="mt-2 text-sm text-navy-500">
              No approved reviews yet. Reviews can be written after a completed purchase.
            </p>
          ) : (
            <ul className="mt-4 space-y-4">
              {reviews.map((review, i) => (
                <li key={i} className="border-t border-navy-100 pt-4 first:border-0 first:pt-0">
                  <Stars rating={review.rating} />
                  {review.title ? <p className="mt-1.5 text-sm font-semibold">{review.title}</p> : null}
                  <p className="mt-1 text-sm leading-relaxed text-navy-600">{review.body}</p>
                  <p className="mt-1.5 text-xs font-semibold text-navy-500">{review.customer}</p>
                  {review.admin_response ? (
                    <div className="mt-2 rounded-lg bg-navy-50 p-3 text-sm text-navy-700">
                      <span className="font-semibold">Revelation Electricals replied: </span>
                      {review.admin_response}
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="h-fit p-6">
          <h2 className="text-lg font-bold">Write a review</h2>
          {!user ? (
            <p className="mt-2 text-sm text-navy-600">
              <Link href={`/login?next=/shop/${product.slug}`} className="font-semibold text-electric-700 hover:underline">Log in</Link>{" "}
              to review this product after purchase.
            </p>
          ) : existingReview ? (
            <p className="mt-2 text-sm text-navy-600">Thank you, you already reviewed this product.</p>
          ) : !canReview ? (
            <p className="mt-2 text-sm text-navy-600">You can review this product after an order with it is completed.</p>
          ) : (
            <div className="mt-3">
              <ActionForm action={submitReviewAction} submitLabel="Submit review" pendingLabel="Sending…">
                <input type="hidden" name="kind" value="product" />
                <input type="hidden" name="productId" value={product.id} />
                <Field label="Rating" htmlFor="rating">
                  <select id="rating" name="rating" required className={inputClass} defaultValue="5">
                    <option value="5">5 — Excellent</option>
                    <option value="4">4 — Good</option>
                    <option value="3">3 — Fair</option>
                    <option value="2">2 — Poor</option>
                    <option value="1">1 — Bad</option>
                  </select>
                </Field>
                <Field label="Title (optional)" htmlFor="title">
                  <input id="title" name="title" maxLength={120} className={inputClass} />
                </Field>
                <Field label="Your review" htmlFor="body">
                  <textarea id="body" name="body" rows={4} required className={inputClass} />
                </Field>
              </ActionForm>
            </div>
          )}
        </Card>
      </div>

      {related.length > 0 ? (
        <div className="mt-12">
          <h2 className="text-xl font-bold">More in {product.category_name}</h2>
          <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
