"use client";

import { useEffect, type RefObject } from "react";

/** How long to wait for the launch intro to finish before giving up on focusing. */
const MAX_WAIT_MS = 4000;
const POLL_MS = 150;

/**
 * Focuses a text box on computers only. On phones and tablets a focused box opens the
 * keyboard, which covers the page (and the launch intro), so there the player taps it themselves.
 * Waits until the launch intro is gone so focus never lands under it.
 */
export function useDesktopAutoFocus(ref: RefObject<HTMLInputElement | null>) {
  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) {
      return;
    }
    const startedAt = Date.now();
    let timer = 0;
    const tryFocus = () => {
      if (document.querySelector(".sm-splash")) {
        if (Date.now() - startedAt < MAX_WAIT_MS) {
          timer = window.setTimeout(tryFocus, POLL_MS);
        }
        return;
      }
      ref.current?.focus({ preventScroll: true });
    };
    tryFocus();
    return () => window.clearTimeout(timer);
  }, [ref]);
}
