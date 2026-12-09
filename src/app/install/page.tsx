import type { Metadata } from "next";
import { InstallButton } from "@/components/pwa";
import { Card } from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata: Metadata = { title: "Install the app" };

export default function InstallPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <p className="text-xs font-bold tracking-[0.18em] text-electric-700 uppercase">Install</p>
      <h1 className="mt-2 text-3xl font-bold">Install Revelation Electricals</h1>
      <p className="mt-3 text-[15px] text-navy-600">
        Add the site to your phone or computer. It opens like an app, with the same account, bookings and orders.
      </p>

      <div className="mt-6 rounded-xl border border-navy-100 bg-white p-5">
        <InstallButton className="text-base" />
        <p className="mt-2 text-xs text-navy-500">
          If the install button is not shown, your browser is not offering the prompt. Use the steps below.
        </p>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Card className="p-5">
          <h2 className="flex items-center gap-2 text-base font-semibold"><Icon name="download" className="h-4 w-4" /> Android (Chrome)</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-navy-600">
            <li>Open this site in Chrome.</li>
            <li>Tap the three-dot menu.</li>
            <li>Tap “Add to Home screen” or “Install app”.</li>
            <li>Confirm. The icon appears on your home screen.</li>
          </ol>
        </Card>
        <Card className="p-5">
          <h2 className="flex items-center gap-2 text-base font-semibold"><Icon name="download" className="h-4 w-4" /> iPhone and iPad (Safari)</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-navy-600">
            <li>Open this site in Safari.</li>
            <li>Tap the Share button.</li>
            <li>Tap “Add to Home Screen”.</li>
            <li>Tap “Add”.</li>
          </ol>
          <p className="mt-2 text-xs text-navy-500">
            On iOS, browser push notifications need iOS 16.4 or later and the installed app. In-app notifications always work.
          </p>
        </Card>
        <Card className="p-5">
          <h2 className="flex items-center gap-2 text-base font-semibold"><Icon name="download" className="h-4 w-4" /> Windows, Mac and ChromeOS</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-navy-600">
            <li>Open this site in Chrome or Edge.</li>
            <li>Click the install icon in the address bar.</li>
            <li>Click “Install”.</li>
          </ol>
        </Card>
        <Card className="p-5">
          <h2 className="flex items-center gap-2 text-base font-semibold"><Icon name="shield" className="h-4 w-4" /> What works offline</h2>
          <p className="mt-2 text-sm text-navy-600">
            Recently viewed pages can open without a connection. Booking, payment and account pages always need a working
            connection. We never cache card or payment information.
          </p>
        </Card>
      </div>
    </div>
  );
}
