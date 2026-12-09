import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { logoutAction } from "@/lib/actions/auth";
import { Logo } from "@/components/logo";
import { Icon } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const db = getDb();
  const count = (sql: string, ...args: Array<string | number>) =>
    (db.prepare(sql).get(...args) as { c: number }).c;

  const badges = {
    bookings: count("SELECT COUNT(*) AS c FROM service_bookings WHERE status = 'pending'"),
    orders: count("SELECT COUNT(*) AS c FROM orders WHERE status IN ('paid','processing')"),
    messages: count("SELECT COUNT(*) AS c FROM messages WHERE sender_id NOT IN (SELECT id FROM users WHERE role = 'admin') AND read_at IS NULL"),
    reviews: count("SELECT COUNT(*) AS c FROM reviews WHERE status = 'pending'"),
    contact: count("SELECT COUNT(*) AS c FROM contact_submissions WHERE status = 'new'"),
  };

  const links = [
    { href: "/admin", label: "Overview", icon: "grid" },
    { href: "/admin/bookings", label: "Bookings", icon: "wrench", badge: badges.bookings },
    { href: "/admin/orders", label: "Orders", icon: "box", badge: badges.orders },
    { href: "/admin/services", label: "Services", icon: "settings" },
    { href: "/admin/products", label: "Products & stock", icon: "tag" },
    { href: "/admin/customers", label: "Customers", icon: "users" },
    { href: "/admin/payments", label: "Payments", icon: "wallet" },
    { href: "/admin/messages", label: "Messages", icon: "message", badge: badges.messages },
    { href: "/admin/reviews", label: "Reviews", icon: "star", badge: badges.reviews },
    { href: "/admin/contact", label: "Contact messages", icon: "mail", badge: badges.contact },
    { href: "/admin/content", label: "Site content", icon: "bulb" },
  ];

  return (
    <div className="min-h-dvh bg-navy-50">
      <div className="bg-navy-950 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Logo variant="light" compact />
            <span className="rounded-full bg-gold-500 px-2.5 py-0.5 text-[11px] font-bold text-navy-950">ADMIN</span>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <Link href="/" className="text-navy-300 hover:text-white">View site</Link>
            <span className="text-navy-500">|</span>
            <span className="text-navy-200">{admin.name}</span>
            <form action={logoutAction}>
              <button type="submit" className="flex items-center gap-1.5 rounded-md px-2 py-1 text-navy-300 hover:bg-white/10 hover:text-white">
                <Icon name="logout" className="h-4 w-4" />
                Log out
              </button>
            </form>
          </div>
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 lg:flex-row">
        <aside className="lg:w-56 lg:shrink-0">
          <nav className="flex gap-1 overflow-x-auto rounded-xl border border-navy-100 bg-white p-2 lg:flex-col" aria-label="Admin">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="flex shrink-0 items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium whitespace-nowrap text-navy-700 hover:bg-navy-50 hover:text-navy-950"
              >
                <Icon name={link.icon} className="h-4 w-4 text-navy-400" />
                <span className="flex-1">{link.label}</span>
                {"badge" in link && link.badge ? (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-gold-500 px-1.5 text-[10px] font-bold text-navy-950">
                    {link.badge > 9 ? "9+" : link.badge}
                  </span>
                ) : null}
              </Link>
            ))}
          </nav>
        </aside>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
