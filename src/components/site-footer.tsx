import Link from "next/link";
import { businessMotto, businessName, contactDetails, whatsappLink } from "@/lib/settings";
import { Logo } from "./logo";
import { Icon } from "./icons";

export function SiteFooter() {
  const contact = contactDetails();
  return (
    <footer className="mt-16 bg-navy-950 text-navy-200">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo variant="light" />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-navy-300">
            Electrical installations, repairs and quality appliances for homes and businesses.
          </p>
          {businessMotto() ? (
            <p className="mt-3 text-sm font-semibold text-gold-300 italic">“{businessMotto()}”</p>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-3 text-xs">
            {contact.facebook ? (
              <a href={contact.facebook} className="hover:text-gold-300" rel="noopener noreferrer" target="_blank">
                Facebook
              </a>
            ) : null}
            {contact.instagram ? (
              <a href={contact.instagram} className="hover:text-gold-300" rel="noopener noreferrer" target="_blank">
                Instagram
              </a>
            ) : null}
          </div>
        </div>

        <div>
          <h3 className="text-sm font-bold tracking-wide text-white uppercase">Company</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link href="/about" className="hover:text-white">About us</Link></li>
            <li><Link href="/services" className="hover:text-white">Our services</Link></li>
            <li><Link href="/shop" className="hover:text-white">Shop appliances</Link></li>
            <li><Link href="/reviews" className="hover:text-white">Customer reviews</Link></li>
            <li><Link href="/contact" className="hover:text-white">Contact us</Link></li>
            <li><Link href="/install" className="hover:text-white">Install the app</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-bold tracking-wide text-white uppercase">Customer care</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link href="/account/bookings" className="hover:text-white">Track a booking</Link></li>
            <li><Link href="/account/orders" className="hover:text-white">Track an order</Link></li>
            <li><Link href="/account/messages" className="hover:text-white">Messages</Link></li>
            <li><Link href="/register" className="hover:text-white">Create an account</Link></li>
            <li><Link href="/login" className="hover:text-white">Login</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-bold tracking-wide text-white uppercase">Contact</h3>
          <ul className="mt-4 space-y-3 text-sm">
            {contact.phone ? (
              <li className="flex items-start gap-2">
                <Icon name="phone" className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" />
                <a href={`tel:${contact.phone.replace(/\s/g, "")}`} className="hover:text-white">{contact.phone}</a>
              </li>
            ) : null}
            {contact.whatsapp ? (
              <li className="flex items-start gap-2">
                <Icon name="message" className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" />
                <a
                  href={whatsappLink(contact.whatsapp, "Hello Revelation Electricals.")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white"
                >
                  WhatsApp us
                </a>
              </li>
            ) : null}
            {contact.email ? (
              <li className="flex items-start gap-2">
                <Icon name="mail" className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" />
                <a href={`mailto:${contact.email}`} className="hover:text-white">{contact.email}</a>
              </li>
            ) : null}
            {contact.address ? (
              <li className="flex items-start gap-2">
                <Icon name="pin" className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" />
                <span>{contact.address}</span>
              </li>
            ) : null}
            {contact.hours ? (
              <li className="flex items-start gap-2">
                <Icon name="clock" className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" />
                <span>{contact.hours}</span>
              </li>
            ) : null}
            {!contact.phone && !contact.email && !contact.address ? (
              <li className="text-navy-400">Use the contact form and we will reply.</li>
            ) : null}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-navy-400 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {businessName()}. All rights reserved.</p>
          <p>Prices are in Ghana Cedis (GHS). Payments are handled by Paystack.</p>
        </div>
      </div>
    </footer>
  );
}
