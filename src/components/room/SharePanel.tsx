"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";

const COPIED_MESSAGE_MS = 2000;

export function SharePanel({ code }: { code: string }) {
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

  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line p-5 text-center">
      <p className="text-sm text-muted">Send this link to a friend, or tell them the code:</p>
      <div className="font-mono text-3xl font-bold tracking-[0.3em] text-accent">{code}</div>
      <Button variant="secondary" onClick={copyInviteLink}>
        {wasCopied ? "Link copied ✓" : "Copy invite link"}
      </Button>
    </div>
  );
}
