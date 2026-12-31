"use client";

import { useEffect } from "react";

const TOAST_MS = 5000;

/**
 * A short message pinned to the bottom of the screen. Used where the thing tapped is far down a
 * long list (the store, the game grid), so the message is never shown off-screen above it.
 * Calls `onDone` after a few seconds.
 */
export function Toast({ text, isError, onDone }: { text: string; isError: boolean; onDone: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(onDone, TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [text, onDone]);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4 pb-[env(safe-area-inset-bottom)]">
      <p
        role={isError ? "alert" : "status"}
        className={`pointer-events-auto max-w-md rounded-xl border border-line bg-surface-raised px-4 py-3 text-center text-sm shadow-lg ${isError ? "text-danger" : "text-success"}`}
      >
        {text}
      </p>
    </div>
  );
}
