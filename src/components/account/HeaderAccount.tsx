"use client";

import Link from "next/link";
import { useAuth } from "@/lib/client/auth";
import { AvatarBadge } from "./AvatarBadge";

/** Top-right of every page: coins + avatar when signed in, otherwise a sign-in link. */
export function HeaderAccount() {
  const { isLoaded, session, account } = useAuth();

  if (!isLoaded) {
    return <span className="h-8 w-24" aria-hidden />;
  }

  return (
    <nav className="flex items-center gap-2 text-sm">
      <Link href="/store" className="rounded-lg px-2.5 py-1.5 font-semibold text-muted hover:bg-surface-raised hover:text-ink">
        🛍️ Store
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
