"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { AvatarBadge } from "@/components/account/AvatarBadge";
import { PlayerName } from "@/components/account/PlayerName";
import { EmoteBubble } from "@/components/room/EmoteBubble";
import { Button } from "@/components/ui/Button";
import { Toast } from "@/components/ui/Toast";
import { buyStoreItem, equipAvatar, equipCosmetic, useAuth } from "@/lib/client/auth";
import type { Account } from "@/lib/store/account";
import { formatCoinsFull } from "@/lib/format/coins";
import {
  AVATARS,
  BADGES,
  EMOTES,
  FRAMES,
  isFreeItem,
  NAME_EFFECTS,
  type CosmeticSlot,
  type ItemKind,
  type StoreItem,
} from "@/lib/store/catalog";

const TABS: { kind: ItemKind; label: string; items: StoreItem[] }[] = [
  { kind: "avatar", label: "🧑‍🎤 Characters", items: AVATARS },
  { kind: "emote", label: "😂 Emotes", items: EMOTES },
  { kind: "frame", label: "🌀 Frames", items: FRAMES },
  { kind: "nameFx", label: "✨ Name effects", items: NAME_EFFECTS },
  { kind: "badge", label: "🏅 Badges", items: BADGES },
];

/** Which slot a frame, name effect or badge goes in. Avatars and emotes have none. */
function slotOf(item: StoreItem): CosmeticSlot | null {
  return item.kind === "frame" || item.kind === "nameFx" || item.kind === "badge" ? item.kind : null;
}

function isWearing(item: StoreItem, account: Account | null): boolean {
  if (item.kind === "avatar") {
    return (account?.avatar ?? "smiley") === item.id;
  }
  const slot = slotOf(item);
  return Boolean(slot && account?.[slot] === item.id);
}

/** Emote cards play the full animated bubble on tap, so players see what they're buying. */
function EmotePreview({ item }: { item: StoreItem }) {
  const [playCount, setPlayCount] = useState(0);
  return (
    <button
      type="button"
      aria-label={`Preview ${item.name}`}
      onClick={() => setPlayCount((count) => count + 1)}
      className="relative flex h-20 w-full items-center justify-center text-5xl transition active:scale-95"
    >
      <span className={playCount > 0 ? "opacity-0" : ""}>{item.icon}</span>
      {playCount > 0 && (
        <EmoteBubble key={playCount} emote={item} label={item.detail} className="absolute top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-1/2" />
      )}
      {playCount === 0 && <span className="absolute right-0 bottom-0 text-[10px] font-semibold text-muted">▶ tap</span>}
    </button>
  );
}

function ItemPreview({ item, account }: { item: StoreItem; account: Account | null }) {
  switch (item.kind) {
    case "avatar":
      return <AvatarBadge avatarId={item.id} frameId={account?.frame} size="lg" />;
    case "emote":
      return <EmotePreview item={item} />;
    case "frame":
      return (
        <span className="flex h-20 items-center">
          <AvatarBadge avatarId={account?.avatar} frameId={item.id} size="lg" />
        </span>
      );
    case "nameFx":
      return (
        <span className="flex h-20 max-w-full items-center text-2xl font-extrabold">
          <PlayerName name={item.name} look={{ nameFx: item.id }} />
        </span>
      );
    case "badge":
      return (
        <span className="flex h-20 items-center text-5xl">
          <span className={`badge-fx ${item.id}`}>{item.icon}</span>
        </span>
      );
  }
}

interface ItemCardProps {
  item: StoreItem;
  account: Account | null;
  isOwned: boolean;
  isEquipped: boolean;
  canAfford: boolean;
  isSignedIn: boolean;
  isBusy: boolean;
  onBuy: () => void;
  onEquip: () => void;
  onTakeOff: () => void;
}

function ItemCard({ item, account, isOwned, isEquipped, canAfford, isSignedIn, isBusy, onBuy, onEquip, onTakeOff }: ItemCardProps) {
  const isWearable = item.kind !== "emote";
  let action;
  if (!isSignedIn) {
    action = isFreeItem(item) ? (
      <span className="text-sm font-semibold text-success">✓ Free</span>
    ) : (
      <span className="text-sm font-semibold text-warning">🪙 {item.price}</span>
    );
  } else if (item.kind === "avatar" && isEquipped) {
    action = <span className="text-sm font-semibold text-success">✓ Wearing</span>;
  } else if (isEquipped) {
    action = (
      <Button variant="secondary" className="w-full" disabled={isBusy} onClick={onTakeOff}>
        ✓ Wearing · Take off
      </Button>
    );
  } else if (isOwned && isWearable) {
    action = (
      <Button variant="secondary" className="w-full" disabled={isBusy} onClick={onEquip}>
        Wear
      </Button>
    );
  } else if (isOwned) {
    action = <span className="text-sm font-semibold text-success">✓ {isFreeItem(item) ? "Free" : "Owned"}</span>;
  } else {
    action = (
      <Button className="w-full" disabled={isBusy || !canAfford} onClick={onBuy}>
        🪙 {item.price}
      </Button>
    );
  }

  return (
    <div
      className={
        "flex flex-col items-center gap-2 rounded-2xl border bg-surface-raised p-3 text-center " +
        (isEquipped ? "border-success" : "border-line")
      }
    >
      <ItemPreview item={item} account={account} />
      <div>
        <p className="font-semibold">{item.name}</p>
        {item.kind === "emote" && <p className="text-xs text-muted">“{item.detail}”</p>}
        {slotOf(item) && <p className="text-xs text-muted">{item.detail}</p>}
      </div>
      <div className="mt-auto flex h-10 w-full items-center justify-center">{action}</div>
    </div>
  );
}

export function StoreView() {
  const { isLoaded, session, account } = useAuth();
  const [tab, setTab] = useState<ItemKind>("avatar");
  const [busyItem, setBusyItem] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const clearMessage = useCallback(() => setMessage(null), []);

  const isSignedIn = Boolean(session);
  const owned = new Set(account?.ownedItemIds ?? []);
  const items = TABS.find((entry) => entry.kind === tab)?.items ?? AVATARS;

  async function run(itemId: string, action: () => Promise<unknown>, successText: string) {
    setBusyItem(itemId);
    setMessage(null);
    try {
      await action();
      setMessage({ text: successText, isError: false });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Something went wrong.", isError: true });
    } finally {
      setBusyItem(null);
    }
  }

  return (
    <div className="flex flex-col gap-5 pt-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">🛍️ Store</h1>
          <p className="text-sm text-muted">
            Spend coins from your online wins on characters, animated emotes, and frames, name effects and badges
            everyone in your room can see.
          </p>
        </div>
        {isSignedIn && (
          <p className="rounded-full bg-surface-raised px-4 py-2 text-lg font-bold text-warning">
            🪙 {account ? formatCoinsFull(account.coins) : "…"}
          </p>
        )}
      </div>

      {isLoaded && !isSignedIn && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent/50 bg-accent/10 p-4">
          <p className="text-sm">Sign in to earn coins from wins and unlock these. Free emotes work for guests too.</p>
          <Link href="/account" className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-strong">
            Sign in
          </Link>
        </div>
      )}

      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="tablist">
        {TABS.map(({ kind, label }) => (
          <button
            key={kind}
            type="button"
            role="tab"
            aria-selected={tab === kind}
            onClick={() => setTab(kind)}
            className={
              "shrink-0 rounded-xl px-4 py-2 text-sm font-semibold transition " +
              (tab === kind ? "bg-accent text-white" : "bg-surface-raised text-muted hover:text-ink")
            }
          >
            {label}
          </button>
        ))}
      </div>

      {message && <Toast text={message.text} isError={message.isError} onDone={clearMessage} />}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {items.map((item) => (
          <ItemCard
            key={item.id}
            item={item}
            account={account}
            isOwned={isFreeItem(item) || owned.has(item.id)}
            isEquipped={isSignedIn && isWearing(item, account)}
            canAfford={(account?.coins ?? 0) >= item.price}
            isSignedIn={isSignedIn}
            isBusy={busyItem !== null}
            onBuy={() => void run(item.id, () => buyStoreItem(item.id), `${item.icon} ${item.name} unlocked!`)}
            onEquip={() => {
              const slot = slotOf(item);
              void run(
                item.id,
                () => (slot ? equipCosmetic(slot, item.id) : equipAvatar(item.id)),
                slot ? `${item.icon} ${item.name} on! Everyone in your rooms will see it.` : `You are now ${item.name} ${item.icon}`,
              );
            }}
            onTakeOff={() => {
              const slot = slotOf(item);
              if (slot) {
                void run(item.id, () => equipCosmetic(slot, null), `${item.name} taken off.`);
              }
            }}
          />
        ))}
      </div>
    </div>
  );
}
