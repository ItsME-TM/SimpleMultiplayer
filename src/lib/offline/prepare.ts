"use client";

import { warmOfflineGames } from "./games";

/** Pages that should open with no internet. Kept in step with OFFLINE_PAGES in public/sw.js. */
export const OFFLINE_PAGE_PATHS = ["/", "/offline", "/imposter", "/charades"];

export type OfflineReadiness = "checking" | "ready" | "unsupported" | "failed";

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([promise, new Promise<null>((resolve) => window.setTimeout(() => resolve(null), ms))]);
}

/** Files this page has loaded that the app needs to run: its scripts, styles, fonts and icons. */
function loadedAppFiles(): string[] {
  const origin = window.location.origin;
  const urls = new Set<string>();
  for (const entry of performance.getEntriesByType("resource")) {
    try {
      const url = new URL(entry.name);
      if (url.origin === origin && (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/"))) {
        urls.add(url.href);
      }
    } catch {
      // Not a URL we can keep.
    }
  }
  return [...urls];
}

/**
 * Makes sure the offline games work with no internet: downloads every offline game's code, then
 * asks the service worker to keep a copy of everything this page loaded plus the offline pages.
 * Resolves to "unsupported" where there is no service worker (older browsers, `next dev`).
 */
export async function prepareForOffline(): Promise<OfflineReadiness> {
  if (!("serviceWorker" in navigator)) {
    return "unsupported";
  }
  const registration = await withTimeout(navigator.serviceWorker.ready, 8000);
  const worker = registration?.active;
  if (!worker) {
    return "unsupported";
  }
  await warmOfflineGames();
  const reply = await withTimeout(
    new Promise<boolean>((resolve) => {
      const channel = new MessageChannel();
      channel.port1.onmessage = (event: MessageEvent<{ ok?: boolean }>) => resolve(event.data?.ok === true);
      worker.postMessage({ type: "keep-for-offline", urls: loadedAppFiles(), pages: OFFLINE_PAGE_PATHS }, [channel.port2]);
    }),
    20000,
  );
  return reply ? "ready" : "failed";
}
