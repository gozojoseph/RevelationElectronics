import Image from "next/image";
import Link from "next/link";
import { formatMoney, productPriceCents } from "@/lib/money";
import { Icon } from "./icons";

export type ProductCardData = {
  id: number;
  name: string;
  slug: string;
  brand: string | null;
  price_pesewas: number;
  discount_pesewas: number;
  stock: number;
  image_url: string | null;
};

export function ProductCard({ product }: { product: ProductCardData }) {
  const price = productPriceCents(product);
  const onSale = product.discount_pesewas > 0 && product.discount_pesewas < product.price_pesewas;
  const out = product.stock <= 0;
  return (
    <Link
      href={`/shop/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-navy-100 bg-white transition hover:-translate-y-0.5 hover:border-navy-200 hover:shadow-md"
    >
      <div className="relative aspect-4/3 w-full overflow-hidden bg-navy-50">
        {product.image_url ? (
          <Image
            src={product.image_url}
            alt={product.name}
            fill
            sizes="(max-width: 768px) 50vw, 280px"
            className="object-cover transition duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-navy-300">
            <Icon name="box" className="h-10 w-10" />
          </div>
        )}
        {onSale ? (
          <span className="absolute top-2 left-2 rounded-full bg-gold-500 px-2 py-0.5 text-[11px] font-bold text-navy-950">
            Offer
          </span>
        ) : null}
        {out ? (
          <span className="absolute inset-x-0 bottom-0 bg-navy-950/80 py-1 text-center text-[11px] font-semibold text-white">
            Out of stock
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col p-3.5">
        {product.brand ? <p className="text-[11px] font-bold tracking-wide text-electric-700 uppercase">{product.brand}</p> : null}
        <h3 className="mt-1 line-clamp-2 text-sm font-semibold text-navy-900 group-hover:text-electric-700">{product.name}</h3>
        <div className="mt-auto pt-3">
          <div className="flex items-baseline gap-2">
            <span className="text-base font-bold text-navy-950">{formatMoney(price)}</span>
            {onSale ? <span className="text-xs text-navy-400 line-through">{formatMoney(product.price_pesewas)}</span> : null}
          </div>
          <p className="mt-0.5 text-[11px] text-navy-500">
            {out ? "Check back soon" : `${product.stock} in stock`}
          </p>
        </div>
      </div>
    </Link>
  );
}
