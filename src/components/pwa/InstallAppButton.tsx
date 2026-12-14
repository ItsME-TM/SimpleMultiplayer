"use client";

import { promptInstall, useCanInstall } from "./installPrompt";

/**
 * "Install" link in the header. It only appears on browsers that offer installing
 * (Chrome on Android and desktop) and hides once the app is installed or opened as the app.
 * Rendering it also registers the service worker.
 */
export function InstallAppButton({ className }: { className: string }) {
  const canInstall = useCanInstall();
  if (!canInstall) {
    return null;
  }
  return (
    <button type="button" className={className} aria-label="Install app" onClick={() => void promptInstall()}>
      📲<span className="hidden sm:inline"> Install</span>
    </button>
  );
}
