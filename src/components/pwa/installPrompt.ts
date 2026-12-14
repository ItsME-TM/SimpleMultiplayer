"use client";

import { useSyncExternalStore } from "react";

/** Chrome's install event; not in the DOM type library yet. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  interface Window {
    /** Set by the inline script in the root layout if Chrome offers installing before React loads. */
    __deferredInstall?: BeforeInstallPromptEvent | null;
  }
}

let deferred: BeforeInstallPromptEvent | null = null;
let started = false;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

/**
 * Registers the service worker and keeps hold of Chrome's install prompt, once per page.
 * The worker is only registered in production builds so `next dev` never serves stale pages.
 */
export function startPwa() {
  if (started || typeof window === "undefined") {
    return;
  }
  started = true;
  deferred = window.__deferredInstall ?? null;
  if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Install still works from the browser menu without the worker; nothing to show the player.
    });
  }
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferred = event as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    window.__deferredInstall = null;
    notify();
  });
  if (deferred) {
    notify();
  }
}

function subscribe(listener: () => void) {
  startPwa();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** True when Chrome has said the app can be installed and it isn't installed yet. */
export function useCanInstall(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => deferred !== null,
    () => false,
  );
}

/** Shows Chrome's "Install app" dialog. The saved prompt can only be used once. */
export async function promptInstall(): Promise<void> {
  const event = deferred;
  if (!event) {
    return;
  }
  deferred = null;
  window.__deferredInstall = null;
  notify();
  await event.prompt();
}
