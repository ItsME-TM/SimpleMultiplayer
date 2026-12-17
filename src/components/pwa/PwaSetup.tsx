"use client";

import { useEffect } from "react";
import { startPwa } from "./installPrompt";

/** Waits this long after the page opens before downloading offline games, so it never slows the first screen. */
const OFFLINE_WARMUP_DELAY_MS = 6000;

function isInstalledApp(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/**
 * Registers the service worker on every page so Android can offer "Install app". Renders nothing.
 * In the installed app it also saves the offline games in the background (when online), so they
 * open later with no internet even if the offline page was never visited after an update.
 */
export function PwaSetup() {
  useEffect(() => {
    startPwa();
    if (process.env.NODE_ENV !== "production" || !isInstalledApp() || !navigator.onLine) {
      return;
    }
    const timer = window.setTimeout(() => {
      import("@/lib/offline/prepare")
        .then((module) => module.prepareForOffline())
        .catch(() => undefined);
    }, OFFLINE_WARMUP_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return null;
}
