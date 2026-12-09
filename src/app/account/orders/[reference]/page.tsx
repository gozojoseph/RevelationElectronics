import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime, formatMoney } from "@/lib/money";
import { payOrderAction } from "@/lib/actions/shop";
import { Alert, Card, StatusBadge } from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata: Metadata = { title: "Order details" };
export const dynamic = "force-dynamic";

const ORDER_STEPS = ["paid", "processing", "ready_for_collection", "dispatched", "out_for_delivery", "completed"];
const LABELS: Record<string, string> = {
  pending_payment: "Pending payment",
  paid: "Paid",
  processing: "Processing",
  ready_for_collection: "Ready for collection",
  dispatched: "Dispatched",
  out_for_delivery: "Out for delivery",
  completed: "Completed",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

export default async function OrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ reference: string }>;
  searchParams: Promise<{ payment?: string }>;
}) {
  const { reference } = await params;
  const flags = await searchParams;
  const user = await requireUser(`/account/orders/${reference}`);
  const db = getDb();

  const order = db.prepare("SELECT * FROM orders WHERE reference = ? AND user_id = ?").get(reference, user.id) as
    | {
        id: number;
        reference: string;
        status: string;
        payment_status: string;
        fulfilment: string;
        total_pesewas: number;
        subtotal_pesewas: number;
        delivery_fee_pesewas: number;
        discount_pesewas: number;
        delivery_address: string | null;
        delivery_instructions: string | null;
        created_at: string;
        collection_location_id: number | null;
      }
    | undefined;
  if (!order) notFound();

  const items = db
    .prepare(
      `SELECT oi.*, p.slug FROM order_items oi LEFT JOIN products p ON p.id = oi.product_id WHERE oi.order_id = ?`
    )
    .all(order.id) as Array<{ id: number; name: string; sku: string; unit_price_pesewas: number; quantity: number; line_total_pesewas: number; slug: string | null }>;

  const payments = db
    .prepare("SELECT reference, amount_pesewas, status, channel, created_at FROM payments WHERE order_id = ? ORDER BY id DESC")
    .all(order.id) as Array<{ reference: string; amount_pesewas: number; status: string; channel: string | null; created_at: string }>;

  const collection = order.collection_location_id
    ? (db.prepare("SELECT name, address FROM collection_locations WHERE id = ?").get(order.collection_location_id) as
        | { name: string; address: string }
        | undefined)
    : undefined;

  const stepIndex = ORDER_STEPS.indexOf(order.status);

  return (
    <div className="space-y-4">
      <Link href="/account/orders" className="text-sm font-semibold text-electric-700 hover:underline">← All orders</Link>

      {flags.payment === "failed" ? (
        <Alert tone="error">The payment could not be started. Your order is saved as unpaid. You can try again below.</Alert>
      ) : null}
      {flags.payment === "unavailable" ? (
        <Alert tone="warning">Online payment is not configured on this server. Please contact the business.</Alert>
      ) : null}

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-navy-400">{order.reference}</p>
            <h2 className="mt-1 text-2xl font-bold">{formatMoney(order.total_pesewas)}</h2>
            <p className="mt-1 text-sm text-navy-600">
              {order.fulfilment === "delivery" ? "Home delivery" : "Collection from shop"} · {formatDateTime(order.created_at)}
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <StatusBadge status={order.status} />
            <StatusBadge status={order.payment_status} />
          </div>
        </div>

        {order.payment_status !== "paid" && order.status === "pending_payment" ? (
          <form action={payOrderAction} className="mt-4">
            <input type="hidden" name="reference" value={order.reference} />
            <button type="submit" className="w-full rounded-lg bg-electric-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-electric-700 sm:w-auto">
              Pay {formatMoney(order.total_pesewas)} now
            </button>
          </form>
        ) : null}

        {stepIndex >= 0 ? (
          <ol className="mt-6 grid grid-cols-3 gap-2 text-[10px] sm:grid-cols-6 sm:text-xs">
            {ORDER_STEPS.map((step, i) => (
              <li key={step} className="text-center">
                <div className={`mx-auto flex h-6 w-6 items-center justify-center rounded-full ${i <= stepIndex ? "bg-emerald-600 text-white" : "bg-navy-100 text-navy-400"}`}>
                  {i <= stepIndex ? <Icon name="check" className="h-3 w-3" /> : i + 1}
                </div>
                <p className={`mt-1 font-semibold ${i <= stepIndex ? "text-navy-900" : "text-navy-400"}`}>{LABELS[step]}</p>
              </li>
            ))}
          </ol>
        ) : (
          <div className="mt-4"><Alert tone="warning">{LABELS[order.status] ?? order.status}. Contact us if you have questions.</Alert></div>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-5">
          <h3 className="text-base font-bold">Items</h3>
          <ul className="mt-3 divide-y divide-navy-100">
            {items.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-3 py-3">
                <div>
                  {item.slug ? (
                    <Link href={`/shop/${item.slug}`} className="text-sm font-semibold text-navy-900 hover:text-electric-700">{item.name}</Link>
                  ) : (
                    <p className="text-sm font-semibold text-navy-900">{item.name}</p>
                  )}
                  <p className="text-xs text-navy-500">SKU {item.sku} · {item.quantity} × {formatMoney(item.unit_price_pesewas)}</p>
                  {order.status === "completed" ? (
                    item.slug ? <Link href={`/shop/${item.slug}`} className="text-xs font-semibold text-electric-700 hover:underline">Write a review</Link> : null
                  ) : null}
                </div>
                <p className="text-sm font-bold">{formatMoney(item.line_total_pesewas)}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-1.5 border-t border-navy-100 pt-3 text-sm">
            <div className="flex justify-between"><dt className="text-navy-500">Items</dt><dd>{formatMoney(order.subtotal_pesewas)}</dd></div>
            {order.discount_pesewas > 0 ? <div className="flex justify-between text-emerald-700"><dt>Discounts</dt><dd>−{formatMoney(order.discount_pesewas)}</dd></div> : null}
            <div className="flex justify-between"><dt className="text-navy-500">Delivery</dt><dd>{formatMoney(order.delivery_fee_pesewas)}</dd></div>
            <div className="flex justify-between border-t border-navy-100 pt-2 text-base font-bold"><dt>Total</dt><dd>{formatMoney(order.total_pesewas)}</dd></div>
          </dl>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <h3 className="text-base font-bold">{order.fulfilment === "delivery" ? "Delivery details" : "Collection details"}</h3>
            {order.fulfilment === "delivery" ? (
              <div className="mt-2 space-y-1 text-sm text-navy-700">
                <p className="whitespace-pre-line">{order.delivery_address}</p>
                {order.delivery_instructions ? <p className="text-xs text-navy-500">Note: {order.delivery_instructions}</p> : null}
              </div>
            ) : (
              <div className="mt-2 space-y-1 text-sm text-navy-700">
                <p className="font-semibold">{collection?.name}</p>
                <p>{collection?.address}</p>
                <p className="text-xs text-navy-500">We will notify you when the order is ready for collection.</p>
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h3 className="text-base font-bold">Payments</h3>
            {payments.length === 0 ? (
              <p className="mt-2 text-sm text-navy-500">No payment attempts yet.</p>
            ) : (
              <ul className="mt-2 space-y-2 text-xs">
                {payments.map((p) => (
                  <li key={p.reference} className="flex items-center justify-between gap-2">
                    <span className="text-navy-600">{p.reference}</span>
                    <span className="flex items-center gap-1.5"><StatusBadge status={p.status} />{formatMoney(p.amount_pesewas)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5">
            <h3 className="text-base font-bold">Need help?</h3>
            <Link
              href={`/account/messages/new?subject=${encodeURIComponent(`Order ${order.reference}`)}`}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-navy-200 px-4 py-2.5 text-sm font-semibold text-navy-800 hover:bg-navy-50"
            >
              <Icon name="message" className="h-4 w-4" />
              Message the team
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
