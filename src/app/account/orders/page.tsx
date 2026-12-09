import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime, formatMoney } from "@/lib/money";
import { ButtonLink, Card, EmptyState, StatusBadge, buttonStyles } from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata: Metadata = { title: "My orders" };
export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const user = await requireUser("/account/orders");
  const orders = getDb()
    .prepare(
      `SELECT o.*, (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.id) AS items
       FROM orders o WHERE o.user_id = ? ORDER BY o.id DESC LIMIT 100`
    )
    .all(user.id) as Array<{
    reference: string;
    status: string;
    payment_status: string;
    fulfilment: string;
    total_pesewas: number;
    created_at: string;
    items: number;
  }>;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">My orders</h2>
        <ButtonLink href="/shop" variant="electric">Shop appliances</ButtonLink>
      </div>

      {orders.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No orders yet"
            description="Appliance orders appear here with payment and delivery status."
            icon={<Icon name="box" className="h-10 w-10" />}
            action={<ButtonLink href="/shop" variant="electric">Browse the shop</ButtonLink>}
          />
        </div>
      ) : (
        <ul className="mt-5 space-y-3">
          {orders.map((o) => (
            <li key={o.reference}>
              <Card className="p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-navy-400">{o.reference}</p>
                    <p className="text-base font-semibold text-navy-900">{formatMoney(o.total_pesewas)}</p>
                    <p className="mt-0.5 text-sm text-navy-600">
                      {o.items} item{o.items === 1 ? "" : "s"} · {o.fulfilment === "delivery" ? "Home delivery" : "Shop collection"}
                    </p>
                    <p className="text-xs text-navy-500">{formatDateTime(o.created_at)}</p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <div className="flex gap-1.5">
                      <StatusBadge status={o.status} />
                      <StatusBadge status={o.payment_status} />
                    </div>
                    <Link href={`/account/orders/${o.reference}`} className={`${buttonStyles.small} border border-navy-200 text-navy-700 hover:bg-navy-50`}>
                      View order
                    </Link>
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
