"use client";

import { useEffect, useState } from "react";
import { Panel } from "@/components/ui/Panel";
import { fetchSteamReleases, markSeenNow, readSeenAt, todayIso } from "@/lib/client/steamReleasesApi";
import { formatPrice, formatReleaseDay, STEAM_RELEASES_KEEP_DAYS, type SteamReleaseListItem } from "@/lib/steam/releases";

type SortOrder = "newest" | "popular";

interface Loaded {
  releases: SteamReleaseListItem[];
  /** Your last visit before this one; games found after it get a NEW tag. */
  previousSeenAt: string | null;
  today: string;
}

function sortReleases(releases: SteamReleaseListItem[], order: SortOrder): SteamReleaseListItem[] {
  const rank = (release: SteamReleaseListItem) => release.popularityRank ?? Number.MAX_SAFE_INTEGER;
  return [...releases].sort((a, b) =>
    order === "popular"
      ? rank(a) - rank(b) || b.releaseDate.localeCompare(a.releaseDate)
      : b.releaseDate.localeCompare(a.releaseDate) || rank(a) - rank(b),
  );
}

function ReleaseRow({ release, today, isNew }: { release: SteamReleaseListItem; today: string; isNew: boolean }) {
  const price = formatPrice(release);
  const [imageFailed, setImageFailed] = useState(false);
  return (
    <li>
      <a
        href={release.storeUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-3 rounded-xl bg-surface-raised p-2 pr-3 hover:bg-line/60 active:scale-[0.99]"
      >
        <span className="flex h-11 w-[117px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-page text-xl">
          {release.imageUrl && !imageFailed ? (
            // A plain img: Steam's pictures are already small, and next/image would need Steam's hosts in the config.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={release.imageUrl}
              alt=""
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <span aria-hidden>🎮</span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-sm leading-snug font-semibold">
            {isNew && (
              <span className="mr-1.5 inline-block rounded bg-danger px-1 py-px align-[1px] text-[10px] font-bold text-white">NEW</span>
            )}
            {release.name}
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
            <span>{formatReleaseDay(release.releaseDate, today)}</span>
            {price && (
              <>
                <span aria-hidden>·</span>
                <span className={release.isFree ? "font-semibold text-success" : "text-ink"}>{price}</span>
              </>
            )}
            {release.discountPercent > 0 && (
              <span className="rounded bg-success/15 px-1 font-semibold text-success">-{release.discountPercent}%</span>
            )}
          </span>
        </span>
        <span aria-hidden className="shrink-0 text-muted">
          ↗
        </span>
      </a>
    </li>
  );
}

/** The New on Steam page: popular games released on Steam in the last 30 days, refreshed once a day. */
export function NewGamesView() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<SortOrder>("newest");

  useEffect(() => {
    let isActive = true;
    fetchSteamReleases()
      .then((releases) => {
        if (!isActive) {
          return;
        }
        setLoaded({ releases, previousSeenAt: readSeenAt(), today: todayIso() });
        setError(null);
        markSeenNow();
      })
      .catch((loadError: unknown) => {
        if (isActive) {
          setError(loadError instanceof Error ? loadError.message : "Could not load new games.");
        }
      });
    return () => {
      isActive = false;
    };
  }, []);

  const previousSeen = loaded?.previousSeenAt ? Date.parse(loaded.previousSeenAt) : Number.NaN;
  const rows = loaded ? sortReleases(loaded.releases, order) : [];

  return (
    <Panel className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">🎮 New on Steam</h1>
          <p className="text-sm text-muted">Popular games released in the last {STEAM_RELEASES_KEEP_DAYS} days. Updated every day.</p>
        </div>
        <div role="group" aria-label="Sort" className="flex rounded-xl border border-line bg-page p-0.5 text-sm">
          {(["newest", "popular"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={order === value}
              onClick={() => setOrder(value)}
              className={
                "rounded-lg px-3 py-1.5 font-semibold " +
                (order === value ? "bg-accent text-on-accent" : "text-muted hover:text-ink")
              }
            >
              {value === "newest" ? "Newest" : "Popular"}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p role="alert" className="text-center text-sm text-danger">
          {error}
        </p>
      )}

      {!loaded && !error && <p className="animate-pulse py-6 text-center text-muted">Loading…</p>}

      {loaded && rows.length === 0 && (
        <p className="py-6 text-center text-muted">No games yet. The list fills in after the first daily update. 🕹️</p>
      )}

      {rows.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {rows.map((release) => (
            <ReleaseRow
              key={release.appId}
              release={release}
              today={loaded?.today ?? todayIso()}
              isNew={!Number.isNaN(previousSeen) && Date.parse(release.firstSeenAt) > previousSeen}
            />
          ))}
        </ul>
      )}

      <p className="text-center text-xs text-muted">Tap a game to open its Steam page. Prices are in US dollars.</p>
    </Panel>
  );
}
