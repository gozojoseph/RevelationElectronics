import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { logoutAction } from "@/lib/actions/auth";
import { Icon } from "@/components/icons";

const LINKS = [
  { href: "/account", label: "Overview", icon: "grid", exact: true },
  { href: "/account/profile", label: "My profile", icon: "user" },
  { href: "/account/bookings", label: "Service bookings", icon: "wrench" },
  { href: "/account/orders", label: "My orders", icon: "box" },
  { href: "/account/payments", label: "My payments", icon: "wallet" },
  { href: "/account/messages", label: "Messages", icon: "message" },
  { href: "/account/notifications", label: "Notifications", icon: "bell" },
  { href: "/account/wishlist", label: "Wishlist", icon: "heart" },
  { href: "/account/reviews", label: "My reviews", icon: "star" },
  { href: "/account/addresses", label: "Saved addresses", icon: "pin" },
  { href: "/account/settings", label: "Account settings", icon: "settings" },
];

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/account");
  const db = getDb();
  const unreadNotifications = (
    db.prepare("SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND read_at IS NULL").get(user.id) as { c: number }
  ).c;
  const unreadMessages = (
    db
      .prepare(
        `SELECT COUNT(*) AS c FROM messages m JOIN conversations c ON c.id = m.conversation_id
         WHERE c.user_id = ? AND m.sender_id != ? AND m.read_at IS NULL`
      )
      .get(user.id, user.id) as { c: number }
  ).c;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-[0.18em] text-electric-700 uppercase">My account</p>
          <h1 className="mt-1 text-2xl font-bold">Hello, {user.name.split(" ")[0]}</h1>
          <p className="text-sm text-navy-500">{user.email}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/services" className="rounded-lg bg-electric-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-electric-700">
            Book a service
          </Link>
          <Link href="/shop" className="rounded-lg border border-navy-200 bg-white px-3.5 py-2 text-sm font-semibold text-navy-800 hover:bg-navy-50">
            Shop
          </Link>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside>
          <nav className="flex gap-1 overflow-x-auto rounded-xl border border-navy-100 bg-white p-2 lg:flex-col lg:overflow-visible" aria-label="Account">
            {LINKS.map((link) => {
              const badge =
                link.href === "/account/notifications" ? unreadNotifications : link.href === "/account/messages" ? unreadMessages : 0;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className="flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap text-navy-700 hover:bg-navy-50 hover:text-navy-950"
                >
                  <Icon name={link.icon} className="h-4 w-4 text-navy-400" />
                  <span className="flex-1">{link.label}</span>
                  {badge > 0 ? (
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-gold-500 px-1.5 text-[10px] font-bold text-navy-950">
                      {badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
            {user.role === "admin" ? (
              <Link href="/admin" className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold text-electric-800 hover:bg-electric-50">
                <Icon name="shield" className="h-4 w-4" />
                Admin dashboard
              </Link>
            ) : null}
            <form action={logoutAction}>
              <button type="submit" className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-navy-600 hover:bg-red-50 hover:text-red-700">
                <Icon name="logout" className="h-4 w-4" />
                Log out
              </button>
            </form>
          </nav>
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
