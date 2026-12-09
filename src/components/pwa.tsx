"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "./icons";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    const onLoad = () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* Registration is optional; the site still works without it. */
      });
    };
    if (document.readyState === "complete") onLoad();
    else window.addEventListener("load", onLoad, { once: true });
    return () => window.removeEventListener("load", onLoad);
  }, []);
  return null;
}

export function InstallButton({ className = "" }: { className?: string }) {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if (window.matchMedia("(display-mode: standalone)").matches) setInstalled(true);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed) return null;

  if (!promptEvent) {
    return (
      <Link href="/install" className={`inline-flex items-center gap-1.5 text-xs font-semibold text-electric-700 hover:underline ${className}`}>
        <Icon name="install" className="h-4 w-4" />
        Install app
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={async () => {
        await promptEvent.prompt();
        await promptEvent.userChoice;
        setPromptEvent(null);
      }}
      className={`inline-flex items-center gap-1.5 text-xs font-semibold text-electric-700 hover:underline ${className}`}
    >
      <Icon name="install" className="h-4 w-4" />
      Install app
    </button>
  );
}

export function PushToggle({ configured }: { configured: boolean }) {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [subscribed, setSubscribed] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const check = async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        setSupported(false);
        return;
      }
      setSupported(true);
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      setSubscribed(Boolean(sub));
    };
    check().catch(() => setSupported(false));
  }, []);

  async function subscribe() {
    setMessage("");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setMessage("Notifications were not allowed in this browser.");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || ""),
      });
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: sub.toJSON() }),
      });
      if (!res.ok) throw new Error("subscribe failed");
      setSubscribed(true);
      setMessage("Push notifications are on for this device.");
    } catch {
      setMessage("Could not turn on push notifications. In-app notifications still work.");
    }
  }

  async function unsubscribe() {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await fetch("/api/push/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: sub.endpoint }),
      });
      await sub.unsubscribe();
    }
    setSubscribed(false);
    setMessage("Push notifications are off for this device.");
  }

  if (supported === false) {
    return (
      <p className="text-sm text-navy-500">
        This browser does not support push notifications. You will still see notifications inside the app.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {!configured ? (
        <p className="text-sm text-navy-500">
          Push notifications need VAPID keys in the server environment. In-app notifications are active now.
        </p>
      ) : null}
      <button
        type="button"
        disabled={!configured}
        onClick={subscribed ? unsubscribe : subscribe}
        className="inline-flex items-center gap-2 rounded-lg border border-navy-200 bg-white px-3.5 py-2 text-sm font-semibold text-navy-800 hover:bg-navy-50 disabled:opacity-50"
      >
        <Icon name="bell" className="h-4 w-4" />
        {subscribed ? "Turn off browser notifications" : "Turn on browser notifications"}
      </button>
      {message ? <p className="text-xs text-navy-500">{message}</p> : null}
    </div>
  );
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) output[i] = raw.charCodeAt(i);
  return output;
}
