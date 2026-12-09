import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getSettings, WEEKDAYS } from "@/lib/settings";
import { formatMoney } from "@/lib/money";
import {
  deleteFaqAction,
  deleteLocationAction,
  postAnnouncementAction,
  saveFaqAction,
  saveSettingsAction,
  saveShippingAction,
  toggleAnnouncementAction,
  updateAvailabilityAction,
  updateFaqAction,
} from "@/lib/actions/admin";
import { ActionForm } from "@/components/action-form";
import { Alert, Card, Field, inputClass } from "@/components/ui";

export const metadata: Metadata = { title: "Site content" };
export const dynamic = "force-dynamic";

export default async function AdminContentPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin();
  const { saved } = await searchParams;
  const db = getDb();
  const settings = getSettings();
  const faqs = db.prepare("SELECT * FROM faqs ORDER BY sort_order, id").all() as Array<{ id: number; question: string; answer: string; active: number }>;
  const deliveries = db.prepare("SELECT * FROM delivery_locations ORDER BY active DESC, sort_order, id").all() as Array<{ id: number; name: string; fee_pesewas: number; active: number }>;
  const collections = db.prepare("SELECT * FROM collection_locations ORDER BY active DESC, id").all() as Array<{ id: number; name: string; address: string; active: number }>;
  const availability = db.prepare("SELECT * FROM appointment_availability ORDER BY weekday").all() as Array<{ weekday: number; open_time: string; close_time: string; slot_minutes: number; active: number }>;
  const announcements = db.prepare("SELECT * FROM announcements ORDER BY id DESC LIMIT 10").all() as Array<{ id: number; title: string; body: string; active: number }>;

  return (
    <div className="max-w-4xl space-y-4">
      <div>
        <h1 className="text-xl font-bold">Site content and settings</h1>
        <p className="text-sm text-navy-500">Everything here is visible on the public site as soon as you save it.</p>
      </div>
      {saved ? <Alert tone="success">Saved.</Alert> : null}

      <Card className="p-5">
        <h2 className="text-base font-bold">Business details</h2>
        <div className="mt-3">
          <ActionForm action={saveSettingsAction} submitLabel="Save all site settings">
            <Field label="Business name" htmlFor="business_name" hint="Shown in the browser tab and footer.">
              <input id="business_name" name="business_name" defaultValue={settings.business_name} className={inputClass} />
            </Field>
            <Field label="Motto" htmlFor="motto" hint="Shown in the footer and on the about page.">
              <input id="motto" name="motto" defaultValue={settings.motto} className={inputClass} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Phone number" htmlFor="contact_phone"><input id="contact_phone" name="contact_phone" defaultValue={settings.contact_phone} className={inputClass} /></Field>
              <Field label="WhatsApp number" htmlFor="whatsapp_number" hint="Include the country code, e.g. 233240000000."><input id="whatsapp_number" name="whatsapp_number" defaultValue={settings.whatsapp_number} className={inputClass} /></Field>
            </div>
            <Field label="Business email" htmlFor="contact_email"><input id="contact_email" name="contact_email" type="email" defaultValue={settings.contact_email} className={inputClass} /></Field>
            <Field label="Physical address" htmlFor="address"><input id="address" name="address" defaultValue={settings.address} className={inputClass} /></Field>
            <Field label="Operating hours (text)" htmlFor="operating_hours"><input id="operating_hours" name="operating_hours" defaultValue={settings.operating_hours} className={inputClass} /></Field>
            <Field label="Google Maps embed URL" htmlFor="map_embed_url" hint="Must start with https://www.google.com/maps/embed">
              <input id="map_embed_url" name="map_embed_url" defaultValue={settings.map_embed_url} className={inputClass} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Facebook URL" htmlFor="facebook_url"><input id="facebook_url" name="facebook_url" defaultValue={settings.facebook_url} className={inputClass} /></Field>
              <Field label="Instagram URL" htmlFor="instagram_url"><input id="instagram_url" name="instagram_url" defaultValue={settings.instagram_url} className={inputClass} /></Field>
            </div>

            <div className="mt-2 border-t border-navy-100 pt-4">
              <h3 className="text-sm font-bold text-navy-800">Home page hero</h3>
              <div className="mt-2 space-y-3">
                <Field label="Headline" htmlFor="hero_headline"><input id="hero_headline" name="hero_headline" defaultValue={settings.hero_headline} className={inputClass} /></Field>
                <Field label="Supporting text" htmlFor="hero_subtext"><textarea id="hero_subtext" name="hero_subtext" rows={2} defaultValue={settings.hero_subtext} className={inputClass} /></Field>
              </div>
            </div>

            <div className="mt-2 border-t border-navy-100 pt-4">
              <h3 className="text-sm font-bold text-navy-800">About page</h3>
              <div className="mt-2 space-y-3">
                <Field label="Introduction" htmlFor="about_intro"><textarea id="about_intro" name="about_intro" rows={3} defaultValue={settings.about_intro} className={inputClass} /></Field>
                <Field label="Mission" htmlFor="about_mission"><textarea id="about_mission" name="about_mission" rows={2} defaultValue={settings.about_mission} className={inputClass} /></Field>
                <Field label="Vision" htmlFor="about_vision"><textarea id="about_vision" name="about_vision" rows={2} defaultValue={settings.about_vision} className={inputClass} /></Field>
                <Field label="Values" htmlFor="about_values" hint="Separate each value with a vertical bar |"><input id="about_values" name="about_values" defaultValue={settings.about_values} className={inputClass} /></Field>
              </div>
            </div>

            <div className="mt-2 border-t border-navy-100 pt-4">
              <h3 className="text-sm font-bold text-navy-800">Booking and order notes</h3>
              <div className="mt-2 space-y-3">
                <Field label="Appointment note" htmlFor="appointment_note"><input id="appointment_note" name="appointment_note" defaultValue={settings.appointment_note} className={inputClass} /></Field>
                <Field label="Delivery note" htmlFor="delivery_note"><input id="delivery_note" name="delivery_note" defaultValue={settings.delivery_note} className={inputClass} /></Field>
                <Field label="Collection note" htmlFor="collection_note"><input id="collection_note" name="collection_note" defaultValue={settings.collection_note} className={inputClass} /></Field>
                <Field label="Currency" htmlFor="currency"><input id="currency" name="currency" defaultValue={settings.currency || "GHS"} className={inputClass} /></Field>
              </div>
            </div>

            <fieldset className="mt-2 rounded-lg border border-navy-100 p-3">
              <legend className="px-1 text-xs font-semibold text-navy-600">Payment and site options</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="online_payments_enabled" defaultChecked={settings.online_payments_enabled === "1"} /> Accept online payments</label>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="pay_after_service_enabled" defaultChecked={settings.pay_after_service_enabled === "1"} /> Offer pay after service</label>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="announcements_enabled" defaultChecked={settings.announcements_enabled !== "0"} /> Show announcement banner</label>
              </div>
            </fieldset>
          </ActionForm>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-base font-bold">Appointment availability</h2>
        <p className="mt-1 text-xs text-navy-500">Customers can only book inside these hours. Slot length is in minutes.</p>
        <form action={updateAvailabilityAction} className="mt-3 space-y-2">
          {WEEKDAYS.map((day, weekday) => {
            const row = availability.find((a) => a.weekday === weekday);
            return (
              <div key={day} className="flex flex-wrap items-center gap-2 rounded-lg border border-navy-100 p-2 text-sm">
                <span className="w-24 font-medium">{day}</span>
                <label className="flex items-center gap-1 text-xs">
                  <input type="checkbox" name={`active_${weekday}`} defaultChecked={row ? row.active === 1 : weekday !== 0} /> Open
                </label>
                <input type="time" name={`open_${weekday}`} defaultValue={row?.open_time ?? "08:00"} className={`${inputClass} w-32 py-1.5`} aria-label={`${day} opening time`} />
                <span className="text-navy-400">to</span>
                <input type="time" name={`close_${weekday}`} defaultValue={row?.close_time ?? "17:00"} className={`${inputClass} w-32 py-1.5`} aria-label={`${day} closing time`} />
                <input type="number" name={`slot_${weekday}`} min={30} step={15} defaultValue={row?.slot_minutes ?? 60} className={`${inputClass} w-24 py-1.5`} aria-label={`${day} slot length`} />
                <span className="text-xs text-navy-500">min slots</span>
              </div>
            );
          })}
          <button type="submit" className="rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-navy-800">Save availability</button>
        </form>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-base font-bold">Delivery areas and fees</h2>
          <ul className="mt-2 space-y-1.5 text-sm">
            {deliveries.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-2">
                <span className={d.active ? "" : "text-navy-400 line-through"}>{d.name} · {formatMoney(d.fee_pesewas)}</span>
                {d.active ? (
                  <form action={deleteLocationAction}>
                    <input type="hidden" name="id" value={d.id} />
                    <input type="hidden" name="kind" value="delivery" />
                    <button type="submit" className="text-xs font-semibold text-red-600 hover:underline">Disable</button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
          <div className="mt-3 border-t border-navy-100 pt-3">
            <ActionForm action={saveShippingAction} submitLabel="Add delivery area" variant="outline">
              <input type="hidden" name="kind" value="delivery" />
              <Field label="Area name" htmlFor="deliveryName"><input id="deliveryName" name="name" required className={inputClass} /></Field>
              <Field label="Fee in GHS" htmlFor="fee"><input id="fee" name="fee" inputMode="decimal" defaultValue="0.00" className={inputClass} /></Field>
              <input type="hidden" name="address" value="Delivery area" />
            </ActionForm>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-base font-bold">Collection locations</h2>
          <ul className="mt-2 space-y-1.5 text-sm">
            {collections.map((c) => (
              <li key={c.id} className="flex items-start justify-between gap-2">
                <span className={c.active ? "" : "text-navy-400 line-through"}>{c.name}<span className="block text-xs text-navy-500">{c.address}</span></span>
                {c.active ? (
                  <form action={deleteLocationAction}>
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="kind" value="collection" />
                    <button type="submit" className="text-xs font-semibold text-red-600 hover:underline">Disable</button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
          <div className="mt-3 border-t border-navy-100 pt-3">
            <ActionForm action={saveShippingAction} submitLabel="Add collection point" variant="outline">
              <input type="hidden" name="kind" value="collection" />
              <Field label="Location name" htmlFor="collectionName"><input id="collectionName" name="name" required className={inputClass} /></Field>
              <Field label="Address" htmlFor="collectionAddress"><input id="collectionAddress" name="address" required className={inputClass} /></Field>
            </ActionForm>
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <h2 className="text-base font-bold">Frequently asked questions</h2>
        <ul className="mt-2 space-y-2">
          {faqs.map((f) => (
            <li key={f.id} className="rounded-lg border border-navy-100 p-3">
              <form action={updateFaqAction} className="space-y-2">
                <input type="hidden" name="id" value={f.id} />
                <input name="question" defaultValue={f.question} className={`${inputClass} py-1.5 text-sm`} aria-label="Question" />
                <textarea name="answer" defaultValue={f.answer} rows={2} className={`${inputClass} py-1.5 text-sm`} aria-label="Answer" />
                <div className="flex gap-2">
                  <button type="submit" className="rounded-md border border-navy-200 px-2.5 py-1.5 text-xs font-semibold text-navy-700 hover:bg-navy-50">Save</button>
                </div>
              </form>
              <form action={deleteFaqAction} className="mt-1">
                <input type="hidden" name="id" value={f.id} />
                <button type="submit" className="text-xs font-semibold text-red-600 hover:underline">Delete</button>
              </form>
            </li>
          ))}
        </ul>
        <div className="mt-3 border-t border-navy-100 pt-3">
          <ActionForm action={saveFaqAction} submitLabel="Add FAQ" variant="outline">
            <Field label="Question" htmlFor="newQuestion"><input id="newQuestion" name="question" required className={inputClass} /></Field>
            <Field label="Answer" htmlFor="newAnswer"><textarea id="newAnswer" name="answer" rows={2} required className={inputClass} /></Field>
          </ActionForm>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-base font-bold">Announcements</h2>
        <p className="mt-1 text-xs text-navy-500">The newest active announcement shows in a banner on the home page.</p>
        <ul className="mt-2 space-y-1.5 text-sm">
          {announcements.map((a) => (
            <li key={a.id} className="flex items-start justify-between gap-2">
              <span className={a.active ? "" : "text-navy-400 line-through"}><span className="font-semibold">{a.title}</span> — {a.body}</span>
              <form action={toggleAnnouncementAction}>
                <input type="hidden" name="id" value={a.id} />
                <button type="submit" className="text-xs font-semibold text-navy-600 hover:underline">{a.active ? "Hide" : "Show"}</button>
              </form>
            </li>
          ))}
        </ul>
        <div className="mt-3 border-t border-navy-100 pt-3">
          <ActionForm action={postAnnouncementAction} submitLabel="Publish announcement" variant="outline">
            <Field label="Title" htmlFor="title"><input id="title" name="title" required className={inputClass} /></Field>
            <Field label="Message" htmlFor="body"><input id="body" name="body" required className={inputClass} /></Field>
          </ActionForm>
        </div>
      </Card>
    </div>
  );
}
