"use client";

import { useState } from "react";

const COPIED_MESSAGE_MS = 2000;

/** Copies the current room link. Shared by the waiting screen and the room code chip. */
export function useCopyInviteLink() {
  const [wasCopied, setWasCopied] = useState(false);

  async function copyInviteLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setWasCopied(true);
      setTimeout(() => setWasCopied(false), COPIED_MESSAGE_MS);
    } catch {
      // Clipboard can be blocked (e.g. plain http on a LAN). The code is shown on screen anyway.
      window.prompt("Copy this link:", window.location.href);
    }
  }

  return { wasCopied, copyInviteLink };
}
