import "server-only";
import {
  STEAM_RELEASES_KEEP_DAYS,
  isoDaysBefore,
  parseSearchResults,
  pickRecentReleases,
  releaseFromFeatured,
  type FeaturedItem,
  type SteamRelease,
  type SteamReleaseListItem,
} from "@/lib/steam/releases";
import { RoomError } from "./roomError";
import { getSupabaseAdmin } from "./supabaseAdmin";

/** Steam's "popular new releases", newest first, games only (no DLC or soundtracks), US prices. */
const SEARCH_URL =
  "https://store.steampowered.com/search/results/?query&sort_by=Released_DESC&category1=998&filter=popularnew&infinite=1&cc=us&l=english";
const FEATURED_URL = "https://store.steampowered.com/api/featuredcategories?cc=us&l=english";
const APP_DETAILS_URL = "https://store.steampowered.com/api/appdetails?filters=release_date&cc=us&l=english&appids=";

/** Two pages of 50 cover a busy month of popular releases without hammering Steam. */
const SEARCH_PAGES = 2;
const PAGE_SIZE = 50;
const REQUEST_TIMEOUT_MS = 15_000;

interface SteamReleaseRow {
  app_id: number;
  name: string;
  release_date: string;
  image_url: string | null;
  store_url: string;
  price_cents: number | null;
  original_price_cents: number | null;
  discount_percent: number;
  is_free: boolean;
  popularity_rank: number | null;
  first_seen_at?: string;
}

export interface RefreshResult {
  source: "search" | "featured";
  found: number;
  saved: number;
  deleted: number;
}

async function getJson(url: string): Promise<unknown> {
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "SimpleMultiplayer/1.0 (new games list)" },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Steam answered ${response.status} for ${new URL(url).pathname}`);
  }
  return response.json();
}

/** Main source: the store search page, which shows each game's release date. */
async function fetchFromSearch(): Promise<SteamRelease[]> {
  const releases: SteamRelease[] = [];
  for (let page = 0; page < SEARCH_PAGES; page += 1) {
    const start = page * PAGE_SIZE;
    const body = (await getJson(`${SEARCH_URL}&start=${start}&count=${PAGE_SIZE}`)) as { results_html?: unknown };
    if (typeof body.results_html !== "string") {
      throw new Error("Steam search answered without results_html");
    }
    const rows = parseSearchResults(body.results_html, start + 1);
    releases.push(...rows);
    if (rows.length === 0) {
      break;
    }
  }
  return releases;
}

/** Backup source when the search page changes: Steam's "New Releases" list, with each date looked up one by one. */
async function fetchFromFeatured(): Promise<SteamRelease[]> {
  const body = (await getJson(FEATURED_URL)) as { new_releases?: { items?: FeaturedItem[] } };
  const items = (body.new_releases?.items ?? []).slice(0, 40);
  const releases: SteamRelease[] = [];
  for (const [index, item] of items.entries()) {
    if (typeof item.id !== "number") {
      continue;
    }
    try {
      const details = (await getJson(`${APP_DETAILS_URL}${item.id}`)) as Record<
        string,
        { success?: boolean; data?: { release_date?: { coming_soon?: boolean; date?: string } } }
      >;
      const date = details[String(item.id)]?.data?.release_date;
      const release = date && !date.coming_soon ? releaseFromFeatured(item, date.date ?? null, index + 1) : null;
      if (release) {
        releases.push(release);
      }
    } catch (error) {
      console.warn(`[steam] No release date for app ${item.id}:`, error instanceof Error ? error.message : error);
    }
  }
  return releases;
}

function toRow(release: SteamRelease): SteamReleaseRow {
  return {
    app_id: release.appId,
    name: release.name,
    release_date: release.releaseDate,
    image_url: release.imageUrl,
    store_url: release.storeUrl,
    price_cents: release.priceCents,
    original_price_cents: release.originalPriceCents,
    discount_percent: release.discountPercent,
    is_free: release.isFree,
    popularity_rank: release.popularityRank,
  };
}

function fromRow(row: Required<SteamReleaseRow>): SteamReleaseListItem {
  return {
    appId: Number(row.app_id),
    name: row.name,
    releaseDate: row.release_date,
    imageUrl: row.image_url,
    storeUrl: row.store_url,
    priceCents: row.price_cents,
    originalPriceCents: row.original_price_cents,
    discountPercent: row.discount_percent,
    isFree: row.is_free,
    popularityRank: row.popularity_rank,
    firstSeenAt: row.first_seen_at,
  };
}

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Deletes games released more than 30 days ago. The database also does this itself every night. */
export async function deleteOldSteamReleases(): Promise<number> {
  const { data, error } = await getSupabaseAdmin().rpc("cleanup_old_steam_releases");
  if (error) {
    throw new RoomError("Could not delete old Steam releases.", 500, error.message);
  }
  return typeof data === "number" ? data : 0;
}

/**
 * The daily job: reads Steam's newest popular releases, saves the last 30 days of them (one row per game,
 * prices and ranks updated on every run), then deletes anything older than 30 days.
 */
export async function refreshSteamReleases(): Promise<RefreshResult> {
  let source: RefreshResult["source"] = "search";
  let releases: SteamRelease[] = [];
  try {
    releases = pickRecentReleases(await fetchFromSearch(), todayUtc());
  } catch (error) {
    console.warn("[steam] Search page failed, trying the New Releases list:", error instanceof Error ? error.message : error);
  }
  if (releases.length === 0) {
    source = "featured";
    try {
      releases = pickRecentReleases(await fetchFromFeatured(), todayUtc());
    } catch (error) {
      throw new RoomError("Could not read new releases from Steam.", 502, error instanceof Error ? error.message : String(error));
    }
  }

  let saved = 0;
  if (releases.length > 0) {
    // first_seen_at is left out, so a game keeps the time it first appeared; everything else refreshes.
    const { error, count } = await getSupabaseAdmin()
      .from("steam_releases")
      .upsert(
        releases.map((release) => ({ ...toRow(release), updated_at: new Date().toISOString() })),
        { onConflict: "app_id", count: "exact" },
      );
    if (error) {
      throw new RoomError("Could not save Steam releases.", 500, error.message);
    }
    saved = count ?? releases.length;
  }

  const deleted = await deleteOldSteamReleases();
  return { source, found: releases.length, saved, deleted };
}

/** Games released in the last 30 days, newest first (most popular first on the same day). */
export async function listSteamReleases(): Promise<SteamReleaseListItem[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("steam_releases")
    .select(
      "app_id, name, release_date, image_url, store_url, price_cents, original_price_cents, discount_percent, is_free, popularity_rank, first_seen_at",
    )
    .gte("release_date", isoDaysBefore(todayUtc(), STEAM_RELEASES_KEEP_DAYS))
    .order("release_date", { ascending: false })
    .order("popularity_rank", { ascending: true, nullsFirst: false })
    .limit(200);
  if (error) {
    throw new RoomError("Could not load new Steam games.", 500, error.message);
  }
  return ((data ?? []) as Required<SteamReleaseRow>[]).map(fromRow);
}
