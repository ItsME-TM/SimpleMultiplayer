"use client";

import Link from "next/link";
import { useState } from "react";
import { AvatarBadge } from "@/components/account/AvatarBadge";
import { Button } from "@/components/ui/Button";
import { buyStoreItem, equipAvatar, useAuth } from "@/lib/client/auth";
import { AVATARS, EMOTES, isFreeItem, type ItemKind, type StoreItem } from "@/lib/store/catalog";

const TABS: { kind: ItemKind; label: string }[] = [
  { kind: "avatar", label: "🧑‍🎤 Characters" },
  { kind: "emote", label: "😂 Emotes" },
];

interface ItemCardProps {
  item: StoreItem;
  isOwned: boolean;
  isEquipped: boolean;
  canAfford: boolean;
  isSignedIn: boolean;
  isBusy: boolean;
  onBuy: () => void;
  onEquip: () => void;
}

function ItemCard({ item, isOwned, isEquipped, canAfford, isSignedIn, isBusy, onBuy, onEquip }: ItemCardProps) {
  let action;
  if (!isSignedIn) {
    action = isFreeItem(item) ? (
      <span className="text-sm font-semibold text-success">✓ Free</span>
    ) : (
      <span className="text-sm font-semibold text-warning">🪙 {item.price}</span>
    );
  } else if (item.kind === "avatar" && isEquipped) {
    action = <span className="text-sm font-semibold text-success">✓ Wearing</span>;
  } else if (isOwned && item.kind === "avatar") {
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
      {item.kind === "avatar" ? (
        <AvatarBadge avatarId={item.id} size="lg" />
      ) : (
        <span className="flex h-20 items-center text-5xl">{item.icon}</span>
      )}
      <div>
        <p className="font-semibold">{item.name}</p>
        {item.kind === "emote" && <p className="text-xs text-muted">“{item.detail}”</p>}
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

  const isSignedIn = Boolean(session);
  const owned = new Set(account?.ownedItemIds ?? []);
  const items = tab === "avatar" ? AVATARS : EMOTES;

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
          <p className="text-sm text-muted">Spend coins from your online wins on characters and emotes.</p>
        </div>
        {isSignedIn && (
          <p className="rounded-full bg-surface-raised px-4 py-2 text-lg font-bold text-warning">
            🪙 {account ? account.coins : "…"}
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

      <div className="flex gap-2" role="tablist">
        {TABS.map(({ kind, label }) => (
          <button
            key={kind}
            type="button"
            role="tab"
            aria-selected={tab === kind}
            onClick={() => setTab(kind)}
            className={
              "rounded-xl px-4 py-2 text-sm font-semibold transition " +
              (tab === kind ? "bg-accent text-white" : "bg-surface-raised text-muted hover:text-ink")
            }
          >
            {label}
          </button>
        ))}
      </div>

      {message && (
        <p role="status" className={`text-center text-sm ${message.isError ? "text-danger" : "text-success"}`}>
          {message.text}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {items.map((item) => (
          <ItemCard
            key={item.id}
            item={item}
            isOwned={isFreeItem(item) || owned.has(item.id)}
            isEquipped={item.kind === "avatar" && isSignedIn && (account?.avatar ?? "smiley") === item.id}
            canAfford={(account?.coins ?? 0) >= item.price}
            isSignedIn={isSignedIn}
            isBusy={busyItem !== null}
            onBuy={() => void run(item.id, () => buyStoreItem(item.id), `${item.icon} ${item.name} unlocked!`)}
            onEquip={() => void run(item.id, () => equipAvatar(item.id), `You are now ${item.name} ${item.icon}`)}
          />
        ))}
      </div>
    </div>
  );
}
