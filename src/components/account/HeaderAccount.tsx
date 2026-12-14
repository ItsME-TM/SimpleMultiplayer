"use client";

import Link from "next/link";
import { useAuth } from "@/lib/client/auth";
import { InstallAppButton } from "@/components/pwa/InstallAppButton";
import { AvatarBadge } from "./AvatarBadge";

const NAV_LINK_CLASS = "rounded-lg px-2 py-1.5 font-semibold text-muted hover:bg-surface-raised hover:text-ink sm:px-2.5";

/** Top-right of every page: install button (when the browser offers it), leaderboard, friends and store links, plus coins + avatar when signed in, otherwise a sign-in link. */
export function HeaderAccount() {
  const { isLoaded, session, account } = useAuth();

  if (!isLoaded) {
    return <span className="h-8 w-24" aria-hidden />;
  }

  return (
    <nav className="flex items-center gap-1 text-sm sm:gap-2">
      <InstallAppButton className={NAV_LINK_CLASS} />
      <Link href="/leaderboard" className={NAV_LINK_CLASS} aria-label="Leaderboard">
        🏆<span className="hidden sm:inline"> Ranks</span>
      </Link>
      {session && (
        <Link href="/friends" className={NAV_LINK_CLASS} aria-label="Friends">
          👥<span className="hidden sm:inline"> Friends</span>
        </Link>
      )}
      <Link href="/store" className={NAV_LINK_CLASS} aria-label="Store">
        🛍️<span className="hidden sm:inline"> Store</span>
      </Link>
      {session ? (
        <Link
          href="/account"
          className="flex items-center gap-2 rounded-full border border-line bg-surface-raised py-0.5 pr-0.5 pl-3 font-semibold hover:border-accent"
        >
          <span className="text-warning">🪙 {account ? account.coins : "…"}</span>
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
