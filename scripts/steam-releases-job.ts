/**
 * The daily "New on Steam" job, run by the GitHub Action in .github/workflows/steam-releases.yml.
 * Reads Steam's newest popular releases, keeps the last 30 days, and hands them to the database function
 * save_steam_releases, which saves them and deletes anything older than 30 days in one transaction.
 * No web server or cron endpoint is involved: the Action talks to the database directly.
 *
 * Needs SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) and SUPABASE_SECRET_KEY.
 * Run locally with: npm run job:steam   (add --dry-run to print what it found without saving)
 */
import {
  parseSearchResults,
  pickRecentReleases,
  releaseFromFeatured,
  type FeaturedItem,
  type SteamRelease,
} from "../src/lib/steam/releases.ts";

/** Steam's "popular new releases", newest first, games only (no DLC or soundtracks), US prices. */
const SEARCH_URL =
  "https://store.steampowered.com/search/results/?query&sort_by=Released_DESC&category1=998&filter=popularnew&infinite=1&cc=us&l=english";
const FEATURED_URL = "https://store.steampowered.com/api/featuredcategories?cc=us&l=english";
const APP_DETAILS_URL = "https://store.steampowered.com/api/appdetails?filters=release_date&cc=us&l=english&appids=";

/** Two pages of 50 cover a busy month of popular releases without hammering Steam. */
const SEARCH_PAGES = 2;
const PAGE_SIZE = 50;
const REQUEST_TIMEOUT_MS = 20_000;

async function getJson(url: string): Promise<unknown> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { Accept: "application/json", "User-Agent": "SimpleMultiplayer/1.0 (new games list)" },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!response.ok) {
        throw new Error(`Steam answered ${response.status} for ${new URL(url).pathname}`);
      }
      return await response.json();
    } catch (error) {
      lastError = error;
      if (attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 5_000));
      }
    }
  }
  throw lastError;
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
        { data?: { release_date?: { coming_soon?: boolean; date?: string } } }
      >;
      const date = details[String(item.id)]?.data?.release_date;
      const release = date && !date.coming_soon ? releaseFromFeatured(item, date.date ?? null, index + 1) : null;
      if (release) {
        releases.push(release);
      }
    } catch (error) {
      console.warn(`No release date for app ${item.id}:`, error instanceof Error ? error.message : error);
    }
  }
  return releases;
}

function toRow(release: SteamRelease) {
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

async function saveToDatabase(releases: SteamRelease[]): Promise<{ saved: number; deleted: number }> {
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
  const key = process.env.SUPABASE_SECRET_KEY || "";
  if (!url || !key) {
    throw new Error("Set SUPABASE_URL and SUPABASE_SECRET_KEY.");
  }
  const response = await fetch(`${url}/rest/v1/rpc/save_steam_releases`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_rows: releases.map(toRow) }),
    signal: AbortSignal.timeout(30_000),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Database answered ${response.status}: ${text.slice(0, 500)}`);
  }
  return JSON.parse(text) as { saved: number; deleted: number };
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const today = new Date().toISOString().slice(0, 10);

  let source = "search";
  let releases: SteamRelease[] = [];
  try {
    releases = pickRecentReleases(await fetchFromSearch(), today);
  } catch (error) {
    console.warn("Search page failed, trying the New Releases list:", error instanceof Error ? error.message : error);
  }
  if (releases.length === 0) {
    source = "featured";
    releases = pickRecentReleases(await fetchFromFeatured(), today);
  }
  console.log(`Found ${releases.length} games released in the last 30 days (source: ${source}).`);

  if (dryRun) {
    for (const release of releases.slice(0, 20)) {
      console.log(`  ${release.releaseDate}  #${release.popularityRank ?? "-"}  ${release.name}`);
    }
    return;
  }
  // An empty list still goes through, so the database deletes old rows even on a day Steam shows nothing.
  const result = await saveToDatabase(releases);
  console.log(`Saved ${result.saved}, deleted ${result.deleted} older than 30 days.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
