import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { getCart } from "@/lib/cart";
import { getDb } from "@/lib/db";
import { collectionLocations, deliveryLocations, isEnabled } from "@/lib/settings";
import { placeOrderAction } from "@/lib/actions/shop";
import { CheckoutForm } from "@/components/checkout-form";
import { Alert, ButtonLink, Card } from "@/components/ui";
import { paystackConfigured } from "@/lib/paystack";

export const metadata: Metadata = { title: "Checkout" };
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const user = await requireUser("/checkout");
  const cart = await getCart();
  if (cart.lines.length === 0) redirect("/cart");

  const db = getDb();
  const addresses = db
    .prepare(
      "SELECT id, label, recipient, phone, address, city, region FROM user_addresses WHERE user_id = ? AND deleted_at IS NULL ORDER BY is_default DESC, id DESC"
    )
    .all(user.id) as Array<{ id: number; label: string; recipient: string; phone: string; address: string; city: string | null; region: string | null }>;

  const deliveries = deliveryLocations();
  const collections = collectionLocations();
  const paymentsReady = isEnabled("online_payments_enabled") && paystackConfigured();
  const deliveryAllowed = cart.lines.every((l) => l.deliveryAvailable === 1);
  const collectionAllowed = cart.lines.every((l) => l.collectionAvailable === 1);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-2xl font-bold">Checkout</h1>
      <p className="mt-1 text-sm text-navy-600">Review your details, choose delivery or collection, then pay securely.</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Card className="p-6">
          {!paymentsReady ? (
            <div className="mb-5">
              <Alert tone="warning">
                Online payment is not switched on yet, so orders cannot be paid for. Please contact the business or try again later.
              </Alert>
            </div>
          ) : null}
          <CheckoutForm
            action={placeOrderAction}
            user={{ name: user.name, email: user.email, phone: user.phone }}
            addresses={addresses}
            deliveryLocations={deliveries.map((l) => ({ id: l.id, name: l.name, fee_pesewas: l.fee_pesewas }))}
            collectionLocations={collections.map((l) => ({ id: l.id, name: l.name, address: l.address }))}
            subtotal={cart.subtotal}
            deliveryAllowed={deliveryAllowed}
            collectionAllowed={collectionAllowed}
          />
        </Card>

        <Card className="h-fit p-5 lg:sticky lg:top-24">
          <h2 className="text-base font-bold">Your items</h2>
          <ul className="mt-3 divide-y divide-navy-100 text-sm">
            {cart.lines.map((line) => (
              <li key={line.itemId} className="flex justify-between gap-3 py-2">
                <span className="text-navy-700">
                  {line.name} <span className="text-navy-400">× {line.quantity}</span>
                </span>
                <span className="shrink-0 font-semibold">{formatMoney(line.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-navy-500">
            Prices and stock are checked again on the server when you place the order.
          </p>
          <ButtonLink href="/cart" variant="ghost" className="mt-3 w-full">Edit cart</ButtonLink>
          <div className="mt-3 rounded-lg bg-navy-50 p-3 text-xs text-navy-600">
            By paying you agree to our delivery and collection terms. You need a connection to complete payment.
            <Link href="/contact" className="ml-1 font-semibold text-electric-700 hover:underline">Need help?</Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
