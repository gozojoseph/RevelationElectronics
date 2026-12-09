import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getCart } from "@/lib/cart";
import { formatMoney } from "@/lib/money";
import { removeCartAction, updateCartAction } from "@/lib/actions/shop";
import { ButtonLink, Card, EmptyState, inputClass } from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata: Metadata = { title: "Shopping cart" };
export const dynamic = "force-dynamic";

export default async function CartPage() {
  const cart = await getCart();

  if (cart.lines.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14">
        <h1 className="text-2xl font-bold">Your cart</h1>
        <div className="mt-6">
          <EmptyState
            title="Your cart is empty"
            description="Browse the shop and add the appliances you need."
            icon={<Icon name="cart" className="h-10 w-10" />}
            action={<ButtonLink href="/shop" variant="electric">Go to the shop</ButtonLink>}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-2xl font-bold">Your cart</h1>
      <p className="mt-1 text-sm text-navy-600">{cart.count} item{cart.count === 1 ? "" : "s"} ready for checkout.</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-3">
          {cart.lines.map((line) => (
            <Card key={line.itemId} className="flex gap-4 p-4">
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-navy-50 sm:h-24 sm:w-24">
                {line.image ? (
                  <Image src={line.image} alt={line.name} fill sizes="96px" className="object-cover" />
                ) : (
                  <span className="flex h-full items-center justify-center text-navy-300"><Icon name="box" /></span>
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                <Link href={`/shop/${line.slug}`} className="text-sm font-semibold text-navy-900 hover:text-electric-700">
                  {line.name}
                </Link>
                <p className="mt-0.5 text-xs text-navy-500">SKU {line.sku}</p>
                <p className="mt-1 text-sm font-bold text-navy-900">{formatMoney(line.price)}</p>
                <div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-2">
                  <form action={updateCartAction} className="flex items-center gap-2">
                    <input type="hidden" name="itemId" value={line.itemId} />
                    <label className="sr-only" htmlFor={`qty-${line.itemId}`}>Quantity</label>
                    <input
                      id={`qty-${line.itemId}`}
                      name="quantity"
                      type="number"
                      min={1}
                      max={Math.min(line.stock, 20)}
                      defaultValue={line.quantity}
                      className={`${inputClass} w-20 py-1.5`}
                    />
                    <button type="submit" className="rounded-md border border-navy-200 px-2.5 py-1.5 text-xs font-semibold text-navy-700 hover:bg-navy-50">
                      Update
                    </button>
                    <span className="text-xs text-navy-500">{line.stock} in stock</span>
                  </form>
                  <form action={removeCartAction}>
                    <input type="hidden" name="itemId" value={line.itemId} />
                    <button type="submit" className="text-xs font-semibold text-red-600 hover:underline">Remove</button>
                  </form>
                </div>
              </div>
              <p className="hidden text-sm font-bold text-navy-950 sm:block">{formatMoney(line.lineTotal)}</p>
            </Card>
          ))}
          <Link href="/shop" className="inline-block text-sm font-semibold text-electric-700 hover:underline">
            ← Continue shopping
          </Link>
        </div>

        <Card className="h-fit p-5 lg:sticky lg:top-24">
          <h2 className="text-base font-bold">Order summary</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-navy-600">Subtotal</dt><dd className="font-semibold">{formatMoney(cart.subtotal)}</dd></div>
            {cart.discount > 0 ? (
              <div className="flex justify-between text-emerald-700"><dt>Product discounts</dt><dd className="font-semibold">−{formatMoney(cart.discount)}</dd></div>
            ) : null}
            <div className="flex justify-between text-navy-600"><dt>Delivery</dt><dd className="text-xs">Calculated at checkout</dd></div>
            <div className="mt-2 flex justify-between border-t border-navy-100 pt-3 text-base font-bold">
              <dt>Total before delivery</dt><dd>{formatMoney(cart.subtotal)}</dd>
            </div>
          </dl>
          <ButtonLink href="/checkout" variant="electric" className="mt-5 w-full">Proceed to checkout</ButtonLink>
          <p className="mt-3 text-xs text-navy-500">
            Pay with Mobile Money or a bank card through Paystack. Orders start processing after payment is verified.
          </p>
        </Card>
      </div>
    </div>
  );
}
