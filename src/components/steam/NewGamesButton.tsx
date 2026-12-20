"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { STEAM_SEEN_EVENT, fetchSteamReleases, readSeenAt, todayIso } from "@/lib/client/steamReleasesApi";
import { badgeText, countNewReleases, type SteamReleaseListItem } from "@/lib/steam/releases";

/**
 * Top-left of every page, next to the logo: opens the New on Steam page. A small red badge counts games
 * that arrived since you last opened it; opening the page clears it.
 */
export function NewGamesButton() {
  const [releases, setReleases] = useState<SteamReleaseListItem[]>([]);
  const [newCount, setNewCount] = useState(0);

  useEffect(() => {
    let isActive = true;
    fetchSteamReleases()
      .then((list) => {
        if (isActive) {
          setReleases(list);
          setNewCount(countNewReleases(list, readSeenAt(), todayIso()));
        }
      })
      .catch(() => {
        // The button still works; it just shows no count.
      });
    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    const recount = () => setNewCount(countNewReleases(releases, readSeenAt(), todayIso()));
    window.addEventListener(STEAM_SEEN_EVENT, recount);
    window.addEventListener("storage", recount);
    return () => {
      window.removeEventListener(STEAM_SEEN_EVENT, recount);
      window.removeEventListener("storage", recount);
    };
  }, [releases]);

  const label = newCount > 0 ? `New on Steam: ${newCount} new ${newCount === 1 ? "game" : "games"}` : "New on Steam";

  return (
    <Link
      href="/new-games"
      aria-label={label}
      title={label}
      className={
        "relative flex h-9 w-7 shrink-0 items-center justify-center rounded-lg text-lg leading-none font-semibold " +
        "text-muted hover:bg-surface-raised hover:text-ink sm:w-auto sm:gap-1 sm:px-2.5 sm:text-sm"
      }
    >
      <span aria-hidden>🎮</span>
      <span aria-hidden className="hidden sm:inline">
        New
      </span>
      {newCount > 0 && (
        <span
          aria-hidden
          className="absolute -top-0.5 right-0 flex h-4 min-w-4 animate-pop-in items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold leading-none text-white tabular-nums sm:-right-1"
        >
          {badgeText(newCount)}
        </span>
      )}
    </Link>
  );
}
