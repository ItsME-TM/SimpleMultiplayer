"use client";

import { useEffect } from "react";
import { startPwa } from "./installPrompt";

/** Registers the service worker on every page so Android can offer "Install app". Renders nothing. */
export function PwaSetup() {
  useEffect(() => {
    startPwa();
  }, []);
  return null;
}
