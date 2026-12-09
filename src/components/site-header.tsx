import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { cartCount } from "@/lib/cart";
import { contactDetails, whatsappLink } from "@/lib/settings";
import { getDb } from "@/lib/db";
import { Logo } from "./logo";
import { Icon } from "./icons";
import { InstallButton } from "./pwa";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/services", label: "Services" },
  { href: "/shop", label: "Shop" },
  { href: "/reviews", label: "Reviews" },
  { href: "/contact", label: "Contact" },
];

export async function SiteHeader() {
  const [user, count] = await Promise.all([getCurrentUser(), cartCount()]);
  const contact = contactDetails();
  let unread = 0;
  if (user) {
    const row = getDb()
      .prepare("SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND read_at IS NULL")
      .get(user.id) as { c: number };
    unread = row.c;
  }

  return (
    <header className="sticky top-0 z-40 border-b border-navy-100 bg-white/95 backdrop-blur">
      <div className="hidden bg-navy-950 text-white sm:block">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2 text-xs">
          <div className="flex items-center gap-4">
            {contact.phone ? (
              <a href={`tel:${contact.phone.replace(/\s/g, "")}`} className="flex items-center gap-1.5 hover:text-gold-300">
                <Icon name="phone" className="h-3.5 w-3.5" />
                {contact.phone}
              </a>
            ) : null}
            {contact.whatsapp ? (
              <a
                href={whatsappLink(contact.whatsapp, "Hello Revelation Electricals, I would like some help.")}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 hover:text-gold-300"
              >
                <Icon name="message" className="h-3.5 w-3.5" />
                WhatsApp
              </a>
            ) : null}
            {contact.email ? (
              <a href={`mailto:${contact.email}`} className="flex items-center gap-1.5 hover:text-gold-300">
                <Icon name="mail" className="h-3.5 w-3.5" />
                {contact.email}
              </a>
            ) : null}
            {!contact.phone && !contact.email && !contact.whatsapp ? (
              <span className="text-navy-300">Reliable electrical services and appliances</span>
            ) : null}
          </div>
          <div className="flex items-center gap-4">
            <InstallButton className="text-gold-300 hover:text-white" />
            {user ? (
              <Link href="/account" className="flex items-center gap-1.5 hover:text-gold-300">
                <Icon name="user" className="h-3.5 w-3.5" />
                {user.name.split(" ")[0]}
              </Link>
            ) : (
              <Link href="/login" className="hover:text-gold-300">
                Customer login
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" aria-label="Revelation Electricals home">
          <Logo />
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-lg px-3 py-2 text-sm font-semibold text-navy-700 hover:bg-navy-50 hover:text-navy-950"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1.5">
          {user ? (
            <Link
              href="/account/notifications"
              className="relative rounded-lg p-2.5 text-navy-700 hover:bg-navy-50"
              aria-label="Notifications"
            >
              <Icon name="bell" />
              {unread > 0 ? (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold-500 px-1 text-[10px] font-bold text-navy-950">
                  {unread > 9 ? "9+" : unread}
                </span>
              ) : null}
            </Link>
          ) : null}
          <Link
            href="/cart"
            className="relative rounded-lg p-2.5 text-navy-700 hover:bg-navy-50"
            aria-label={`Shopping cart, ${count} items`}
          >
            <Icon name="cart" />
            {count > 0 ? (
              <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-electric-600 px-1 text-[10px] font-bold text-white">
                {count > 9 ? "9+" : count}
              </span>
            ) : null}
          </Link>
          <Link
            href={user ? "/account" : "/login"}
            className="hidden rounded-lg bg-navy-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-navy-800 sm:inline-flex"
          >
            {user ? "My account" : "Login"}
          </Link>

          <details className="group relative lg:hidden">
            <summary className="list-none rounded-lg p-2.5 text-navy-700 hover:bg-navy-50" aria-label="Open menu">
              <Icon name="menu" />
            </summary>
            <div className="absolute right-0 z-50 mt-2 w-56 rounded-xl border border-navy-100 bg-white p-2 shadow-lg">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="block rounded-lg px-3 py-2 text-sm font-medium text-navy-700 hover:bg-navy-50"
                >
                  {item.label}
                </Link>
              ))}
              <div className="my-1 border-t border-navy-100" />
              <Link
                href={user ? "/account" : "/login"}
                className="block rounded-lg px-3 py-2 text-sm font-semibold text-navy-900 hover:bg-navy-50"
              >
                {user ? "My account" : "Login / Register"}
              </Link>
              <Link href="/install" className="block rounded-lg px-3 py-2 text-sm text-navy-600 hover:bg-navy-50">
                Install app
              </Link>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
