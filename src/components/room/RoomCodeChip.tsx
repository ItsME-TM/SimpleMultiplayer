"use client";

import { useCopyInviteLink } from "@/hooks/useCopyInviteLink";

/** The room code, which copies the invite link when tapped. */
export function RoomCodeChip({ code }: { code: string }) {
  const { wasCopied, copyInviteLink } = useCopyInviteLink();

  return (
    <button
      type="button"
      onClick={copyInviteLink}
      title="Copy invite link"
      className="shrink-0 rounded-lg border border-line bg-surface-raised px-2.5 py-1.5 text-xs text-muted transition hover:border-accent"
    >
      {wasCopied ? (
        <span className="font-semibold text-success">Link copied ✓</span>
      ) : (
        <>
          <span className="hidden sm:inline">Room </span>
          <span className="font-mono font-bold tracking-widest text-ink">{code}</span> 📋
        </>
      )}
    </button>
  );
}
