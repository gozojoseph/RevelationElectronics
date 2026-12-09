import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime, formatMoney } from "@/lib/money";
import {
  cancelOrderAction,
  recordOfflinePaymentAction,
  recordRefundAction,
  updateDispatchAction,
  updateOrderNoteAction,
  updateOrderStatusAction,
} from "@/lib/actions/admin";
import { ActionForm } from "@/components/action-form";
import { Card, Field, StatusBadge, inputClass } from "@/components/ui";

export const metadata: Metadata = { title: "Order detail" };
export const dynamic = "force-dynamic";

const STATUSES = [
  "pending_payment",
  "paid",
  "processing",
  "ready_for_collection",
  "dispatched",
  "out_for_delivery",
  "completed",
  "cancelled",
  "refunded",
];

export default async function AdminOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const orderId = Number(id);
  if (!Number.isInteger(orderId)) notFound();
  const db = getDb();

  const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as
    | {
        id: number;
        reference: string;
        user_id: number;
        customer_name: string;
        email: string;
        phone: string;
        fulfilment: string;
        status: string;
        payment_status: string;
        subtotal_pesewas: number;
        discount_pesewas: number;
        delivery_fee_pesewas: number;
        total_pesewas: number;
        delivery_address: string | null;
        delivery_instructions: string | null;
        admin_notes: string | null;
        cancelled_reason: string | null;
        stock_restored: number;
        created_at: string;
      }
    | undefined;
  if (!order) notFound();

  const items = db.prepare("SELECT * FROM order_items WHERE order_id = ?").all(orderId) as Array<{
    id: number;
    name: string;
    sku: string;
    quantity: number;
    unit_price_pesewas: number;
    line_total_pesewas: number;
  }>;
  const customer = db.prepare("SELECT id, name, email FROM users WHERE id = ?").get(order.user_id) as { id: number; name: string; email: string };
  const payments = db.prepare("SELECT * FROM payments WHERE order_id = ? ORDER BY id DESC").all(orderId) as Array<{
    reference: string;
    amount_pesewas: number;
    status: string;
    provider: string;
    channel: string | null;
    paid_at: string | null;
  }>;
  const collection = order.fulfilment === "collection"
    ? (db.prepare("SELECT c.name, c.address FROM collection_locations c JOIN orders o ON o.collection_location_id = c.id WHERE o.id = ?").get(orderId) as { name: string; address: string } | undefined)
    : undefined;

  return (
    <div className="space-y-4">
      <Link href="/admin/orders" className="text-sm font-semibold text-electric-700 hover:underline">← All orders</Link>

      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-navy-400">{order.reference}</p>
            <h1 className="mt-1 text-xl font-bold">{formatMoney(order.total_pesewas)}</h1>
            <p className="mt-1 text-sm text-navy-600">
              {order.fulfilment === "delivery" ? "Home delivery" : "Collection"} · {formatDateTime(order.created_at)}
            </p>
            <p className="text-xs text-navy-500">
              Customer: <Link href={`/admin/customers/${customer.id}`} className="font-semibold text-electric-700">{customer.name}</Link> · {order.phone} · {order.email}
            </p>
          </div>
          <div className="flex flex-col items-end gap-2"><StatusBadge status={order.status} /><StatusBadge status={order.payment_status} /></div>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-4">
          <Card className="p-4">
            <h2 className="text-base font-bold">Items</h2>
            <table className="mt-2 w-full text-sm">
              <thead className="text-left text-xs text-navy-500"><tr><th className="py-1">Product</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
              <tbody className="divide-y divide-navy-100">
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2"><span className="font-medium">{item.name}</span><span className="block text-xs text-navy-400">{item.sku}</span></td>
                    <td>{item.quantity}</td>
                    <td>{formatMoney(item.unit_price_pesewas)}</td>
                    <td className="font-semibold">{formatMoney(item.line_total_pesewas)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <dl className="mt-3 space-y-1 border-t border-navy-100 pt-2 text-sm">
              <div className="flex justify-between"><dt className="text-navy-500">Items</dt><dd>{formatMoney(order.subtotal_pesewas)}</dd></div>
              <div className="flex justify-between"><dt className="text-navy-500">Discounts</dt><dd>−{formatMoney(order.discount_pesewas)}</dd></div>
              <div className="flex justify-between"><dt className="text-navy-500">Delivery</dt><dd>{formatMoney(order.delivery_fee_pesewas)}</dd></div>
              <div className="flex justify-between font-bold"><dt>Total</dt><dd>{formatMoney(order.total_pesewas)}</dd></div>
            </dl>
          </Card>

          <Card className="p-4">
            <h2 className="text-base font-bold">{order.fulfilment === "delivery" ? "Delivery" : "Collection"}</h2>
            {order.fulfilment === "delivery" ? (
              <div className="mt-2 text-sm text-navy-700">
                <p className="whitespace-pre-line">{order.delivery_address}</p>
                {order.delivery_instructions ? <p className="mt-1 text-xs text-navy-500">Note: {order.delivery_instructions}</p> : null}
              </div>
            ) : (
              <div className="mt-2 text-sm text-navy-700">
                <p className="font-semibold">{collection?.name}</p>
                <p>{collection?.address}</p>
              </div>
            )}
          </Card>

          <Card className="p-4">
            <h2 className="text-base font-bold">Internal notes</h2>
            {order.admin_notes ? <pre className="mt-2 max-h-40 overflow-auto rounded-lg bg-navy-50 p-3 text-xs whitespace-pre-wrap text-navy-700">{order.admin_notes}</pre> : <p className="mt-2 text-sm text-navy-500">No notes yet.</p>}
            <div className="mt-3">
              <ActionForm action={updateOrderNoteAction} submitLabel="Save note" variant="outline">
                <input type="hidden" name="id" value={order.id} />
                <Field label="Note" htmlFor="note"><textarea id="note" name="note" rows={2} defaultValue={order.admin_notes ?? ""} className={inputClass} /></Field>
              </ActionForm>
            </div>
          </Card>

          <Card className="p-4">
            <h2 className="text-base font-bold">Payments</h2>
            {payments.length === 0 ? <p className="mt-2 text-sm text-navy-500">No payment attempts.</p> : (
              <table className="mt-2 w-full text-sm">
                <thead className="text-left text-xs text-navy-500"><tr><th className="py-1">Reference</th><th>Amount</th><th>Type</th><th>Status</th></tr></thead>
                <tbody className="divide-y divide-navy-100">
                  {payments.map((p) => (
                    <tr key={p.reference}>
                      <td className="py-1.5 font-mono text-xs">{p.reference}</td>
                      <td>{formatMoney(p.amount_pesewas)}</td>
                      <td className="text-xs">{p.provider}{p.channel ? ` · ${p.channel}` : ""}</td>
                      <td><StatusBadge status={p.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="p-4">
            <h2 className="text-base font-bold">Update order status</h2>
            <form action={updateOrderStatusAction} className="mt-2 space-y-2">
              <input type="hidden" name="id" value={order.id} />
              <select name="status" defaultValue={order.status} className={inputClass}>
                {STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}
              </select>
              <button type="submit" className="w-full rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-navy-800">Save status</button>
              <p className="text-xs text-navy-500">Cancelling or refunding restores stock once. The customer is notified.</p>
            </form>
          </Card>

          <Card className="p-4">
            <h2 className="text-base font-bold">Dispatch details</h2>
            <div className="mt-2">
              <ActionForm action={updateDispatchAction} submitLabel="Save dispatch" variant="outline">
                <input type="hidden" name="id" value={order.id} />
                <Field label="Rider or dispatch note" htmlFor="dispatch"><input id="dispatch" name="dispatch" placeholder="e.g. Rider 024..., dispatched 3pm" className={inputClass} /></Field>
              </ActionForm>
            </div>
          </Card>

          <Card className="p-4">
            <h2 className="text-base font-bold">Offline payment</h2>
            <div className="mt-2">
              <ActionForm action={recordOfflinePaymentAction} submitLabel="Record payment" variant="outline">
                <input type="hidden" name="purpose" value="order" />
                <input type="hidden" name="targetId" value={order.id} />
                <Field label="Amount received (GHS)" htmlFor="offlineAmount"><input id="offlineAmount" name="amount" inputMode="decimal" required className={inputClass} /></Field>
                <Field label="Method" htmlFor="offlineMethod">
                  <select id="offlineMethod" name="method" className={inputClass}><option>Cash</option><option>Mobile Money</option><option>Bank transfer</option><option>Other</option></select>
                </Field>
              </ActionForm>
            </div>
          </Card>

          <Card className="p-4">
            <h2 className="text-base font-bold">Refund</h2>
            <p className="mt-1 text-xs text-navy-500">Use this after you refund the customer in the Paystack dashboard. It records the refund and restores stock.</p>
            <div className="mt-2">
              <ActionForm action={recordRefundAction} submitLabel="Record refund" variant="danger">
                <input type="hidden" name="id" value={order.id} />
                <Field label="Reason" htmlFor="reason"><input id="reason" name="reason" className={inputClass} /></Field>
              </ActionForm>
            </div>
          </Card>

          <Card className="p-4">
            <h2 className="text-base font-bold">Cancel order</h2>
            <div className="mt-2">
              <ActionForm action={cancelOrderAction} submitLabel="Cancel order" variant="danger">
                <input type="hidden" name="id" value={order.id} />
                <Field label="Reason" htmlFor="cancelReason"><input id="cancelReason" name="reason" className={inputClass} /></Field>
              </ActionForm>
            </div>
            {order.stock_restored ? <p className="mt-2 text-xs text-emerald-700">Stock has already been restored for this order.</p> : null}
          </Card>
        </div>
      </div>
    </div>
  );
}
