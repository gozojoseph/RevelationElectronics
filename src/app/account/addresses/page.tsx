import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { deleteAddressAction, saveAddressAction } from "@/lib/actions/shop";
import { Alert, Card, Field, inputClass } from "@/components/ui";

export const metadata: Metadata = { title: "Saved addresses" };
export const dynamic = "force-dynamic";

export default async function AddressesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser("/account/addresses");
  const { error } = await searchParams;
  const addresses = getDb()
    .prepare("SELECT * FROM user_addresses WHERE user_id = ? AND deleted_at IS NULL ORDER BY is_default DESC, id DESC")
    .all(user.id) as Array<{
    id: number;
    label: string;
    recipient: string;
    phone: string;
    address: string;
    city: string | null;
    region: string | null;
    is_default: number;
  }>;

  return (
    <div>
      <h2 className="text-xl font-bold">Saved addresses</h2>
      <p className="mt-1 text-sm text-navy-500">Saved addresses make checkout faster.</p>
      {error ? <div className="mt-3"><Alert tone="error">Please fill in the label, recipient, phone and full address.</Alert></div> : null}

      <div className="mt-5 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-2">
          {addresses.length === 0 ? (
            <Card className="p-5 text-sm text-navy-500">No saved addresses yet. Add one on the right.</Card>
          ) : (
            addresses.map((a) => (
              <Card key={a.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-navy-900">
                      {a.label} {a.is_default ? <span className="ml-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">Default</span> : null}
                    </p>
                    <p className="mt-1 text-sm text-navy-700">{a.address}{a.city ? `, ${a.city}` : ""}{a.region ? `, ${a.region}` : ""}</p>
                    <p className="mt-0.5 text-xs text-navy-500">{a.recipient} · {a.phone}</p>
                  </div>
                  <form action={deleteAddressAction}>
                    <input type="hidden" name="id" value={a.id} />
                    <button type="submit" className="text-xs font-semibold text-red-600 hover:underline">Delete</button>
                  </form>
                </div>
              </Card>
            ))
          )}
        </div>

        <Card className="h-fit p-5">
          <h3 className="text-base font-bold">Add an address</h3>
          <form action={saveAddressAction} className="mt-3 space-y-3">
            <Field label="Label" htmlFor="label" hint="e.g. Home, Office">
              <input id="label" name="label" required maxLength={60} className={inputClass} />
            </Field>
            <Field label="Recipient name" htmlFor="recipient">
              <input id="recipient" name="recipient" required defaultValue={user.name} className={inputClass} />
            </Field>
            <Field label="Phone" htmlFor="phone">
              <input id="phone" name="phone" type="tel" required defaultValue={user.phone ?? ""} className={inputClass} />
            </Field>
            <Field label="Address" htmlFor="address">
              <textarea id="address" name="address" rows={3} required className={inputClass} />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="City" htmlFor="city"><input id="city" name="city" className={inputClass} /></Field>
              <Field label="Region" htmlFor="region"><input id="region" name="region" className={inputClass} /></Field>
            </div>
            <label className="flex items-center gap-2 text-sm text-navy-700">
              <input type="checkbox" name="isDefault" /> Make this my default address
            </label>
            <button type="submit" className="w-full rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-navy-800">
              Save address
            </button>
          </form>
        </Card>
      </div>
    </div>
  );
}
