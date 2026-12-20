/**
 * Pure helpers for the "New on Steam" list: reading Steam's store pages and deciding which games to keep.
 * No server or browser imports here, so `npm run test:steam` can test it with plain Node.
 */

/** How many days of releases the site keeps and shows. Older rows are deleted by the daily job. */
export const STEAM_RELEASES_KEEP_DAYS = 30;

/** One game as the daily job saves it and the site shows it. */
export interface SteamRelease {
  appId: number;
  name: string;
  /** Release day as YYYY-MM-DD (Steam's own date, no time zone). */
  releaseDate: string;
  imageUrl: string | null;
  storeUrl: string;
  /** Price now, in US cents. null when Steam shows no price (for example "Free To Play" or not sold yet). */
  priceCents: number | null;
  /** Price before a launch discount, in US cents, or null when there is no discount. */
  originalPriceCents: number | null;
  discountPercent: number;
  isFree: boolean;
  /** Position in Steam's "popular new releases" list (1 = most popular), or null when unknown. */
  popularityRank: number | null;
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

function isoDate(year: number, month: number, day: number): string | null {
  if (!Number.isInteger(year) || year < 1990 || year > 2200 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1) {
    return null; // e.g. Feb 31
  }
  return date.toISOString().slice(0, 10);
}

/**
 * Reads the release dates Steam shows, like "Dec 18, 2026", "18 Dec, 2026" or "December 18, 2026".
 * Returns YYYY-MM-DD, or null for vague dates ("Coming soon", "Q1 2027", "2027").
 */
export function parseSteamDate(text: string): string | null {
  const clean = text.replace(/\s+/g, " ").trim().toLowerCase();
  const monthFirst = /^([a-z]+)\.? (\d{1,2}),? (\d{4})$/.exec(clean);
  if (monthFirst) {
    const month = MONTHS[monthFirst[1].slice(0, 3)];
    return month ? isoDate(Number(monthFirst[3]), month, Number(monthFirst[2])) : null;
  }
  const dayFirst = /^(\d{1,2}) ([a-z]+)\.?,? (\d{4})$/.exec(clean);
  if (dayFirst) {
    const month = MONTHS[dayFirst[2].slice(0, 3)];
    return month ? isoDate(Number(dayFirst[3]), month, Number(dayFirst[1])) : null;
  }
  return null;
}

/** The day `days` before `todayIso` (both YYYY-MM-DD). */
export function isoDaysBefore(todayIso: string, days: number): string {
  const date = new Date(`${todayIso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/** Turns HTML text like "Tom &amp; Jerry&#39;s" into plain text. */
export function decodeHtml(text: string): string {
  return text
    .replace(/<[^>]*>/g, "")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
      if (code[0] === "#") {
        const value = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
        return Number.isFinite(value) && value > 0 && value < 0x110000 ? String.fromCodePoint(value) : "";
      }
      return ENTITIES[code.toLowerCase()] ?? match;
    })
    .replace(/\s+/g, " ")
    .trim();
}

function attribute(tag: string, name: string): string | null {
  const match = new RegExp(`\\s${name}="([^"]*)"`, "i").exec(tag);
  return match ? match[1] : null;
}

/** Only Steam's own image and store hosts are saved, so a changed page can't slip another site's link into the list. */
function steamUrl(raw: string | null): string | null {
  if (!raw) {
    return null;
  }
  try {
    const url = new URL(decodeHtml(raw));
    const host = url.hostname;
    const isSteam =
      host === "store.steampowered.com" || host.endsWith(".steamstatic.com") || host.endsWith(".akamaihd.net");
    return url.protocol === "https:" && isSteam ? url.toString() : null;
  } catch {
    return null;
  }
}

export function storeUrlFor(appId: number): string {
  return `https://store.steampowered.com/app/${appId}/`;
}

/** The small capsule in search results is 120px wide; the same image also comes 231px wide, which looks sharp in the list. */
function biggerCapsule(url: string | null): string | null {
  return url ? url.replace("capsule_sm_120", "capsule_231x87") : null;
}

function cents(raw: string | null): number | null {
  if (raw === null || raw === "") {
    return null;
  }
  const value = Number(raw);
  return Number.isInteger(value) && value >= 0 && value < 100_000_00 ? value : null;
}

/**
 * Reads one page of Steam store search results (the `results_html` of
 * store.steampowered.com/search/results/?infinite=1). Skips bundles and packages, which hold several games,
 * and rows whose release date isn't a real day yet. `firstRank` is the list position of the first row.
 */
export function parseSearchResults(html: string, firstRank = 1): SteamRelease[] {
  const releases: SteamRelease[] = [];
  // Each game is one <a class="search_result_row ..."> block; anything before the first one is skipped.
  const rows = html.split(/(?=<a\s[^>]*class="[^"]*search_result_row)/i).filter((chunk) => /^<a\s/i.test(chunk));
  rows.forEach((row, index) => {
    const openTag = /^<a\s[^>]*>/i.exec(row)?.[0] ?? "";
    const appIds = attribute(openTag, "data-ds-appid");
    if (!appIds || !/^\d+$/.test(appIds) || attribute(openTag, "data-ds-packageid") || attribute(openTag, "data-ds-bundleid")) {
      return;
    }
    const appId = Number(appIds);
    const name = decodeHtml(/<span class="title">([\s\S]*?)<\/span>/i.exec(row)?.[1] ?? "").slice(0, 300);
    const releaseText = /<div class="search_released[^"]*">([\s\S]*?)<\/div>/i.exec(row)?.[1] ?? "";
    const releaseDate = parseSteamDate(decodeHtml(releaseText));
    if (!appId || !name || !releaseDate) {
      return;
    }

    const imgTag = /<img\s[^>]*>/i.exec(row)?.[0] ?? "";
    const srcset = attribute(imgTag, "srcset");
    const retina = srcset ? /(\S+)\s+2x/.exec(srcset)?.[1] ?? null : null;
    const imageUrl = steamUrl(retina) ?? biggerCapsule(steamUrl(attribute(imgTag, "src")));

    // The discount block carries both the final price and the discount; an outer div may repeat the price alone.
    const discountTag =
      /<div\s[^>]*data-discount="[^"]*"[^>]*>/i.exec(row)?.[0] ?? /<div\s[^>]*data-price-final="[^"]*"[^>]*>/i.exec(row)?.[0] ?? "";
    const finalCents = cents(attribute(discountTag, "data-price-final"));
    const discount = Math.min(99, Math.max(0, Number(attribute(discountTag, "data-discount") ?? 0) || 0));
    const finalText = decodeHtml(/<div class="discount_final_price[^"]*">([\s\S]*?)<\/div>/i.exec(row)?.[1] ?? "");
    const originalText = decodeHtml(/<div class="discount_original_price">([\s\S]*?)<\/div>/i.exec(row)?.[1] ?? "");
    const isFree = /free/i.test(finalText) || (finalCents === 0 && finalText !== "");
    const originalCents = discount > 0 ? dollarsToCents(originalText) : null;

    releases.push({
      appId,
      name,
      releaseDate,
      imageUrl,
      storeUrl: storeUrlFor(appId),
      priceCents: isFree ? 0 : finalCents && finalCents > 0 ? finalCents : null,
      originalPriceCents: isFree ? null : originalCents,
      discountPercent: isFree ? 0 : discount,
      isFree,
      popularityRank: firstRank + index,
    });
  });
  return releases;
}

/** "$19.99" or "19,99€" to 1999 cents; null when there's no number. */
export function dollarsToCents(text: string): number | null {
  const match = /(\d{1,6})(?:[.,](\d{2}))?/.exec(text.replace(/\s/g, ""));
  if (!match) {
    return null;
  }
  return Number(match[1]) * 100 + Number(match[2] ?? 0);
}

/** A game from Steam's "New Releases" list (api/featuredcategories), before its release date is known. */
export interface FeaturedItem {
  id?: unknown;
  name?: unknown;
  header_image?: unknown;
  large_capsule_image?: unknown;
  final_price?: unknown;
  original_price?: unknown;
  discount_percent?: unknown;
  discounted?: unknown;
}

/**
 * The backup source: a "New Releases" item plus the date from api/appdetails
 * (`release_date: { coming_soon, date }`). Returns null when the game isn't out yet or the data is odd.
 */
export function releaseFromFeatured(item: FeaturedItem, releaseDateText: string | null, rank: number): SteamRelease | null {
  const appId = typeof item.id === "number" && Number.isInteger(item.id) && item.id > 0 ? item.id : null;
  const name = typeof item.name === "string" ? decodeHtml(item.name).slice(0, 300) : "";
  const releaseDate = releaseDateText ? parseSteamDate(releaseDateText) : null;
  if (!appId || !name || !releaseDate) {
    return null;
  }
  const finalCents = typeof item.final_price === "number" ? cents(String(item.final_price)) : null;
  const discount = typeof item.discount_percent === "number" ? Math.min(99, Math.max(0, Math.round(item.discount_percent))) : 0;
  const originalCents = discount > 0 && typeof item.original_price === "number" ? cents(String(item.original_price)) : null;
  const image =
    steamUrl(typeof item.header_image === "string" ? item.header_image : null) ??
    steamUrl(typeof item.large_capsule_image === "string" ? item.large_capsule_image : null);
  const isFree = finalCents === 0;
  return {
    appId,
    name,
    releaseDate,
    imageUrl: image,
    storeUrl: storeUrlFor(appId),
    priceCents: finalCents,
    originalPriceCents: isFree ? null : originalCents,
    discountPercent: isFree ? 0 : discount,
    isFree,
    popularityRank: rank,
  };
}

/**
 * Keeps games released from `keepDays` days ago up to today (nothing dated in the future),
 * one row per game: the first one seen wins, which is the more popular one when lists are in rank order.
 */
export function pickRecentReleases(releases: SteamRelease[], todayIso: string, keepDays = STEAM_RELEASES_KEEP_DAYS): SteamRelease[] {
  const oldest = isoDaysBefore(todayIso, keepDays);
  const seen = new Set<number>();
  const kept: SteamRelease[] = [];
  for (const release of releases) {
    if (seen.has(release.appId) || release.releaseDate < oldest || release.releaseDate > todayIso) {
      continue;
    }
    seen.add(release.appId);
    kept.push(release);
  }
  return kept;
}

/** "Free", "$19.99" or "" (no price shown). */
export function formatPrice(release: Pick<SteamRelease, "isFree" | "priceCents">): string {
  if (release.isFree) {
    return "Free";
  }
  if (release.priceCents === null) {
    return "";
  }
  return `$${(release.priceCents / 100).toFixed(2)}`;
}

/** "Today", "Yesterday", "3 days ago" up to a week, then "Dec 2". */
export function formatReleaseDay(releaseDate: string, todayIso: string): string {
  const days = Math.round((Date.parse(`${todayIso}T00:00:00Z`) - Date.parse(`${releaseDate}T00:00:00Z`)) / 86_400_000);
  if (days <= 0) {
    return "Today";
  }
  if (days === 1) {
    return "Yesterday";
  }
  if (days < 7) {
    return `${days} days ago`;
  }
  return new Date(`${releaseDate}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

/** One game as the site's API sends it. */
export interface SteamReleaseListItem extends SteamRelease {
  /** When the daily job first saw it, so the header can count games that are new since your last look. */
  firstSeenAt: string;
}

/** With no last look on this device, the header counts games released in this many recent days. */
export const FIRST_VISIT_NEW_DAYS = 3;

/**
 * How many games the header's badge counts as new: ones the daily job found after `seenAt` (your last visit
 * to the page). On a first visit, games released in the last few days.
 */
export function countNewReleases(releases: SteamReleaseListItem[], seenAt: string | null, todayIso: string): number {
  const seenTime = seenAt ? Date.parse(seenAt) : Number.NaN;
  if (Number.isNaN(seenTime)) {
    const since = isoDaysBefore(todayIso, FIRST_VISIT_NEW_DAYS - 1);
    return releases.filter((release) => release.releaseDate >= since).length;
  }
  return releases.filter((release) => Date.parse(release.firstSeenAt) > seenTime).length;
}

/** "9+" past nine, so the badge stays one small circle. */
export function badgeText(count: number): string {
  return count > 9 ? "9+" : String(count);
}
