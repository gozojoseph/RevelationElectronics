import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ProductCard, type ProductCardData } from "@/components/product-card";
import { toggleWishlistAction } from "@/lib/actions/shop";
import { ButtonLink, EmptyState } from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata: Metadata = { title: "Wishlist" };
export const dynamic = "force-dynamic";

export default async function WishlistPage() {
  const user = await requireUser("/account/wishlist");
  const items = getDb()
    .prepare(
      `SELECT p.id, p.name, p.slug, p.brand, p.price_pesewas, p.discount_pesewas, p.stock, p.image_url
       FROM wishlists w JOIN products p ON p.id = w.product_id
       WHERE w.user_id = ? AND p.active = 1 AND p.deleted_at IS NULL ORDER BY w.id DESC`
    )
    .all(user.id) as ProductCardData[];

  return (
    <div>
      <h2 className="text-xl font-bold">Wishlist</h2>
      <p className="mt-1 text-sm text-navy-500">Products you saved for later.</p>

      {items.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="Your wishlist is empty"
            description="Tap “Save for later” on any product to keep it here."
            icon={<Icon name="heart" className="h-10 w-10" />}
            action={<ButtonLink href="/shop" variant="electric">Browse products</ButtonLink>}
          />
        </div>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-3">
            {items.map((product) => (
              <div key={product.id}>
                <ProductCard product={product} />
                <form action={toggleWishlistAction} className="mt-1">
                  <input type="hidden" name="productId" value={product.id} />
                  <input type="hidden" name="back" value="/account/wishlist" />
                  <button type="submit" className="text-xs font-semibold text-red-600 hover:underline">Remove from wishlist</button>
                </form>
              </div>
            ))}
          </div>
          <Link href="/shop" className="mt-5 inline-block text-sm font-semibold text-electric-700 hover:underline">← Continue shopping</Link>
        </>
      )}
    </div>
  );
}
