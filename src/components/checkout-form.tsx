"use client";

import { useActionState, useState } from "react";
import type { ActionState } from "@/lib/action-state";
import { formatMoney } from "@/lib/money";
import { Alert, Field, inputClass } from "./ui";
import { Icon } from "./icons";

type Address = { id: number; label: string; recipient: string; phone: string; address: string; city: string | null; region: string | null };
type DeliveryLocation = { id: number; name: string; fee_pesewas: number };
type CollectionLocation = { id: number; name: string; address: string };

export function CheckoutForm({
  action,
  user,
  addresses,
  deliveryLocations,
  collectionLocations,
  subtotal,
  collectionAllowed,
  deliveryAllowed,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  user: { name: string; email: string; phone: string | null };
  addresses: Address[];
  deliveryLocations: DeliveryLocation[];
  collectionLocations: CollectionLocation[];
  subtotal: number;
  deliveryAllowed: boolean;
  collectionAllowed: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [fulfilment, setFulfilment] = useState<"delivery" | "collection">(deliveryAllowed ? "delivery" : "collection");
  const [addressMode, setAddressMode] = useState<"saved" | "new">(addresses.length > 0 ? "saved" : "new");
  const [deliveryLocationId, setDeliveryLocationId] = useState<string>("");
  const [collectionLocationId, setCollectionLocationId] = useState<string>(String(collectionLocations[0]?.id ?? ""));

  const fee = Number(deliveryLocations.find((l) => String(l.id) === deliveryLocationId)?.fee_pesewas ?? 0);
  const total = subtotal + (fulfilment === "delivery" ? fee : 0);

  return (
    <form action={formAction} className="space-y-5">
      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" htmlFor="name">
          <input id="name" name="name" defaultValue={user.name} required className={inputClass} autoComplete="name" />
        </Field>
        <Field label="Phone number" htmlFor="phone">
          <input id="phone" name="phone" type="tel" defaultValue={user.phone ?? ""} required className={inputClass} autoComplete="tel" />
        </Field>
      </div>
      <Field label="Email address" htmlFor="email" hint="Your receipt and order updates go here.">
        <input id="email" name="email" type="email" defaultValue={user.email} required className={inputClass} autoComplete="email" />
      </Field>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-navy-800">How do you want to get your order?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label
            className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 ${
              fulfilment === "delivery" ? "border-electric-500 bg-electric-50" : "border-navy-200 bg-white"
            } ${!deliveryAllowed ? "cursor-not-allowed opacity-50" : ""}`}
          >
            <input
              type="radio"
              name="fulfilment"
              value="delivery"
              checked={fulfilment === "delivery"}
              disabled={!deliveryAllowed}
              onChange={() => setFulfilment("delivery")}
              className="mt-1"
            />
            <span>
              <span className="flex items-center gap-1.5 text-sm font-semibold text-navy-900"><Icon name="truck" className="h-4 w-4" /> Home delivery</span>
              <span className="mt-0.5 block text-xs text-navy-600">Delivery fee depends on your area.</span>
            </span>
          </label>
          <label
            className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 ${
              fulfilment === "collection" ? "border-electric-500 bg-electric-50" : "border-navy-200 bg-white"
            } ${!collectionAllowed ? "cursor-not-allowed opacity-50" : ""}`}
          >
            <input
              type="radio"
              name="fulfilment"
              value="collection"
              checked={fulfilment === "collection"}
              disabled={!collectionAllowed}
              onChange={() => setFulfilment("collection")}
              className="mt-1"
            />
            <span>
              <span className="flex items-center gap-1.5 text-sm font-semibold text-navy-900"><Icon name="pin" className="h-4 w-4" /> Collect from shop</span>
              <span className="mt-0.5 block text-xs text-navy-600">No delivery fee. We tell you when it is ready.</span>
            </span>
          </label>
        </div>
      </fieldset>

      {fulfilment === "delivery" ? (
        <div className="space-y-4 rounded-xl border border-navy-100 bg-navy-50/60 p-4">
          {addresses.length > 0 ? (
            <div className="flex gap-2 text-xs">
              <button
                type="button"
                onClick={() => setAddressMode("saved")}
                className={`rounded-md px-2.5 py-1.5 font-semibold ${addressMode === "saved" ? "bg-navy-900 text-white" : "bg-white text-navy-700"}`}
              >
                Saved address
              </button>
              <button
                type="button"
                onClick={() => setAddressMode("new")}
                className={`rounded-md px-2.5 py-1.5 font-semibold ${addressMode === "new" ? "bg-navy-900 text-white" : "bg-white text-navy-700"}`}
              >
                New address
              </button>
            </div>
          ) : null}

          {addressMode === "saved" ? (
            <Field label="Delivery address" htmlFor="addressId">
              <select id="addressId" name="addressId" required className={inputClass} defaultValue={addresses.find((a) => a.id)?.id}>
                {addresses.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label} — {a.address}
                    {a.city ? `, ${a.city}` : ""}
                  </option>
                ))}
              </select>
            </Field>
          ) : (
            <Field label="Delivery address" htmlFor="deliveryAddress" hint="House number, street, area and a landmark.">
              <textarea id="deliveryAddress" name="deliveryAddress" rows={3} required className={inputClass} />
            </Field>
          )}

          <Field label="Delivery area" htmlFor="deliveryLocationId">
            <select
              id="deliveryLocationId"
              name="deliveryLocationId"
              required
              className={inputClass}
              value={deliveryLocationId}
              onChange={(e) => setDeliveryLocationId(e.target.value)}
            >
              <option value="">Choose your area</option>
              {deliveryLocations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} — {formatMoney(l.fee_pesewas)}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Delivery instructions (optional)" htmlFor="instructions">
            <input id="instructions" name="instructions" maxLength={500} className={inputClass} placeholder="e.g. Call when you arrive at the gate" />
          </Field>
        </div>
      ) : (
        <div className="space-y-4 rounded-xl border border-navy-100 bg-navy-50/60 p-4">
          <Field label="Collection location" htmlFor="collectionLocationId">
            <select
              id="collectionLocationId"
              name="collectionLocationId"
              required
              className={inputClass}
              value={collectionLocationId}
              onChange={(e) => setCollectionLocationId(e.target.value)}
            >
              {collectionLocations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} — {l.address}
                </option>
              ))}
            </select>
          </Field>
          <p className="text-xs text-navy-600">
            We will notify you when your order is ready for collection. Bring your order reference.
          </p>
        </div>
      )}

      <div className="rounded-xl border border-navy-100 bg-white p-4 text-sm">
        <div className="flex justify-between"><span className="text-navy-600">Items</span><span className="font-semibold">{formatMoney(subtotal)}</span></div>
        <div className="mt-1 flex justify-between">
          <span className="text-navy-600">Delivery</span>
          <span className="font-semibold">{fulfilment === "delivery" ? formatMoney(fee) : "Free"}</span>
        </div>
        <div className="mt-2 flex justify-between border-t border-navy-100 pt-2 text-base font-bold">
          <span>Total</span><span>{formatMoney(total)}</span>
        </div>
        <p className="mt-1 text-xs text-navy-500">The server recalculates this amount before payment.</p>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-electric-600 px-4 py-3 text-sm font-bold text-white hover:bg-electric-700 disabled:opacity-60"
      >
        {pending ? "Starting secure payment…" : "Pay now with Paystack"}
      </button>
      <p className="flex items-center justify-center gap-1.5 text-xs text-navy-500">
        <Icon name="shield" className="h-3.5 w-3.5" />
        Payment is verified on our server. We never see your card details.
      </p>
    </form>
  );
}
