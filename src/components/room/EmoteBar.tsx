"use client";

import Link from "next/link";
import { useState } from "react";
import { EMOTES, isFreeItem } from "@/lib/store/catalog";

interface EmoteBarProps {
  ownedItemIds: string[];
  isSignedIn: boolean;
  onSend: (emoteId: string) => Promise<void>;
}

const COOLDOWN_MS = 1500;

/** A row of the player's emotes. Tap one to show it to your opponent. */
export function EmoteBar({ ownedItemIds, isSignedIn, onSend }: EmoteBarProps) {
  const [isCoolingDown, setIsCoolingDown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const owned = new Set(ownedItemIds);
  const available = EMOTES.filter((emote) => isFreeItem(emote) || owned.has(emote.id));
  const lockedCount = EMOTES.length - available.length;

  async function send(emoteId: string) {
    setIsCoolingDown(true);
    setError(null);
    setTimeout(() => setIsCoolingDown(false), COOLDOWN_MS);
    try {
      await onSend(emoteId);
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "Could not send.");
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1 overflow-x-auto rounded-2xl border border-line bg-surface/80 p-1.5">
        {available.map((emote) => (
          <button
            key={emote.id}
            type="button"
            title={emote.detail}
            aria-label={`Send ${emote.name} emote`}
            disabled={isCoolingDown}
            onClick={() => void send(emote.id)}
            className="shrink-0 rounded-xl px-2 py-1 text-2xl transition hover:scale-110 hover:bg-surface-raised disabled:opacity-40"
          >
            {emote.icon}
          </button>
        ))}
        {lockedCount > 0 && (
          <Link
            href={isSignedIn ? "/store" : "/account"}
            className="ml-auto shrink-0 rounded-xl px-2.5 py-1 text-xs font-semibold text-muted hover:bg-surface-raised hover:text-ink"
          >
            🔒 +{lockedCount}
          </Link>
        )}
      </div>
      {error && <p className="text-center text-xs text-danger">{error}</p>}
    </div>
  );
}
