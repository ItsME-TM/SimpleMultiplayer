"use client";

import { Button } from "@/components/ui/Button";
import { useCopyInviteLink } from "@/hooks/useCopyInviteLink";

export function SharePanel({ code }: { code: string }) {
  const { wasCopied, copyInviteLink } = useCopyInviteLink();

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
