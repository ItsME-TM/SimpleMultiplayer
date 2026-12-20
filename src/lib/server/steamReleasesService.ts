import "server-only";
import { STEAM_RELEASES_KEEP_DAYS, isoDaysBefore, type SteamReleaseListItem } from "@/lib/steam/releases";
import { RoomError } from "./roomError";
import { getSupabaseAdmin } from "./supabaseAdmin";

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
  first_seen_at: string;
}

function fromRow(row: SteamReleaseRow): SteamReleaseListItem {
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
  return ((data ?? []) as SteamReleaseRow[]).map(fromRow);
}
