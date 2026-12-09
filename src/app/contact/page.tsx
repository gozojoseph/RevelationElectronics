import type { Metadata } from "next";
import { contactDetails, whatsappLink } from "@/lib/settings";
import { submitContactAction } from "@/lib/actions/contact";
import { ActionForm } from "@/components/action-form";
import { Card, Field, inputClass } from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata: Metadata = { title: "Contact us" };
export const dynamic = "force-dynamic";

export default function ContactPage() {
  const contact = contactDetails();
  const mapSafe = contact.map.startsWith("https://www.google.com/maps/embed") ? contact.map : "";

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <p className="text-xs font-bold tracking-[0.18em] text-electric-700 uppercase">Contact</p>
      <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Get in touch</h1>
      <p className="mt-3 max-w-2xl text-[15px] text-navy-600">
        Send us a message about a service, an order or a product. We reply during business hours.
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <Card className="p-6">
          <h2 className="text-lg font-bold">Send a message</h2>
          <p className="mt-1 text-sm text-navy-500">Your message is saved for our team. We do not use it for marketing.</p>
          <div className="mt-5">
            <ActionForm action={submitContactAction} submitLabel="Send message" pendingLabel="Sending…">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Your name" htmlFor="name">
                  <input id="name" name="name" required className={inputClass} />
                </Field>
                <Field label="Phone (optional)" htmlFor="phone">
                  <input id="phone" name="phone" type="tel" className={inputClass} />
                </Field>
              </div>
              <Field label="Email address" htmlFor="email">
                <input id="email" name="email" type="email" required className={inputClass} />
              </Field>
              <Field label="Subject" htmlFor="subject">
                <input id="subject" name="subject" maxLength={160} className={inputClass} placeholder="e.g. Quote for a shop rewire" />
              </Field>
              <Field label="Message" htmlFor="message">
                <textarea id="message" name="message" rows={5} required className={inputClass} />
              </Field>
            </ActionForm>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-6">
            <h2 className="text-lg font-bold">Business details</h2>
            <ul className="mt-3 space-y-3 text-sm text-navy-700">
              {contact.phone ? (
                <li className="flex items-start gap-2.5">
                  <Icon name="phone" className="mt-0.5 h-4 w-4 text-electric-700" />
                  <a href={`tel:${contact.phone.replace(/\s/g, "")}`} className="hover:underline">{contact.phone}</a>
                </li>
              ) : null}
              {contact.whatsapp ? (
                <li className="flex items-start gap-2.5">
                  <Icon name="message" className="mt-0.5 h-4 w-4 text-electric-700" />
                  <a href={whatsappLink(contact.whatsapp, "Hello Revelation Electricals.")} target="_blank" rel="noopener noreferrer" className="hover:underline">
                    Chat on WhatsApp
                  </a>
                </li>
              ) : null}
              {contact.email ? (
                <li className="flex items-start gap-2.5">
                  <Icon name="mail" className="mt-0.5 h-4 w-4 text-electric-700" />
                  <a href={`mailto:${contact.email}`} className="hover:underline">{contact.email}</a>
                </li>
              ) : null}
              {contact.address ? (
                <li className="flex items-start gap-2.5">
                  <Icon name="pin" className="mt-0.5 h-4 w-4 text-electric-700" />
                  <span>{contact.address}</span>
                </li>
              ) : null}
              {contact.hours ? (
                <li className="flex items-start gap-2.5">
                  <Icon name="clock" className="mt-0.5 h-4 w-4 text-electric-700" />
                  <span>{contact.hours}</span>
                </li>
              ) : null}
              {!contact.phone && !contact.email && !contact.address ? (
                <li className="text-navy-500">
                  The business has not added phone, email or address details yet. Your message via the form will still reach the team.
                </li>
              ) : null}
            </ul>
          </Card>

          {mapSafe ? (
            <Card className="overflow-hidden">
              <iframe
                src={mapSafe}
                title="Business location"
                className="h-72 w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </Card>
          ) : (
            <Card className="p-5 text-sm text-navy-500">
              A Google Maps location can be shown here once the business adds a map embed link in the admin settings.
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
