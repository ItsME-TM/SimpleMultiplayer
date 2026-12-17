"use client";

import Link from "next/link";
import { useAuth } from "@/lib/client/auth";
import { formatCoinsFull, formatCoinsShort } from "@/lib/format/coins";
import { InstallAppButton } from "@/components/pwa/InstallAppButton";
import { AvatarBadge } from "./AvatarBadge";

// Phones: equal square-ish icon buttons. Wider screens: the icon plus its label.
const NAV_LINK_CLASS =
  "flex h-9 w-8 shrink-0 items-center justify-center rounded-lg text-lg leading-none font-semibold text-muted " +
  "hover:bg-surface-raised hover:text-ink sm:w-auto sm:gap-1 sm:px-2.5 sm:text-sm";

/** Top-right of every page: install button (when the browser offers it), leaderboard, friends and store links, plus coins + avatar when signed in, otherwise a sign-in link. */
export function HeaderAccount() {
  const { isLoaded, session, account } = useAuth();

  if (!isLoaded) {
    return <span className="h-8 w-24" aria-hidden />;
  }

  return (
    <nav className="flex shrink-0 items-center gap-0.5 text-sm sm:gap-2">
      <InstallAppButton className={NAV_LINK_CLASS} />
      <Link href="/leaderboard" className={NAV_LINK_CLASS} aria-label="Leaderboard">
        🏆<span className="hidden sm:inline">Ranks</span>
      </Link>
      {session && (
        <Link href="/friends" className={NAV_LINK_CLASS} aria-label="Friends">
          👥<span className="hidden sm:inline">Friends</span>
        </Link>
      )}
      <Link href="/store" className={NAV_LINK_CLASS} aria-label="Store">
        🛍️<span className="hidden sm:inline">Store</span>
      </Link>
      {session ? (
        <Link
          href="/account"
          aria-label={account ? `Your account: ${formatCoinsFull(account.coins)} coins` : "Your account"}
          title={account ? `${formatCoinsFull(account.coins)} coins` : undefined}
          className="ml-1 flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface-raised py-0.5 pr-0.5 pl-2 font-semibold whitespace-nowrap hover:border-accent sm:ml-0 sm:gap-2 sm:pl-3"
        >
          {/* Phones get the short form (211K, 1.2M) so a big balance never squeezes the header; wider screens and the account page show every digit. */}
          <span className="flex items-center gap-1 text-warning tabular-nums" aria-hidden>
            <span className="text-sm leading-none">🪙</span>
            <span className="sm:hidden">{account ? formatCoinsShort(account.coins) : "…"}</span>
            <span className="hidden sm:inline">{account ? formatCoinsFull(account.coins) : "…"}</span>
          </span>
          <AvatarBadge avatarId={account?.avatar} frameId={account?.frame} size="sm" />
        </Link>
      ) : (
        <Link href="/account" className="rounded-lg bg-accent px-3 py-1.5 font-semibold text-white hover:bg-accent-strong">
          Sign in
        </Link>
      )}
    </nav>
  );
}
