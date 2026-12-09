"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { addToCartAction } from "@/lib/actions/shop";
import { buttonStyles } from "./ui";
import { Icon } from "./icons";

export function AddToCart({ productId, stock }: { productId: number; stock: number }) {
  const [state, action, pending] = useActionState(addToCartAction, null);
  const [quantity, setQuantity] = useState(1);
  const max = Math.min(stock, 20);

  if (stock <= 0) {
    return (
      <div className="rounded-lg border border-navy-200 bg-navy-50 px-4 py-3 text-sm font-semibold text-navy-600">
        Out of stock. Contact us and we will tell you when it comes back.
      </div>
    );
  }

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="quantity" value={quantity} />
      <div className="flex items-center gap-3">
        <div className="flex items-center rounded-lg border border-navy-200">
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            className="px-3 py-2 text-navy-700 hover:bg-navy-50"
            aria-label="Decrease quantity"
          >
            −
          </button>
          <span className="min-w-8 text-center text-sm font-semibold">{quantity}</span>
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.min(max, q + 1))}
            className="px-3 py-2 text-navy-700 hover:bg-navy-50"
            aria-label="Increase quantity"
          >
            +
          </button>
        </div>
        <button type="submit" disabled={pending} className={`${buttonStyles.electric} flex-1`}>
          <Icon name="cart" className="h-4 w-4" />
          {pending ? "Adding…" : "Add to cart"}
        </button>
      </div>
      {state?.error ? <p className="text-sm font-medium text-red-600">{state.error}</p> : null}
      {state?.success ? (
        <p className="text-sm font-medium text-emerald-700">
          {state.success}{" "}
          <Link href="/cart" className="font-bold underline">View cart</Link>
        </p>
      ) : null}
    </form>
  );
}
