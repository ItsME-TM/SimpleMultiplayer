import type { SteamReleaseListItem } from "@/lib/steam/releases";

/** Browser side of the "New on Steam" list. */

const SEEN_KEY = "steam-releases-seen-at";
/** Sent on this window when the page marks the list as seen, so the header badge clears straight away. */
export const STEAM_SEEN_EVENT = "steam-releases-seen";

let pending: Promise<SteamReleaseListItem[]> | null = null;

/** The header and the page share one request per page load. A failed request is tried again next time. */
export function fetchSteamReleases(): Promise<SteamReleaseListItem[]> {
  pending ??= fetch("/api/steam-releases")
    .then(async (response) => {
      const data: { releases?: SteamReleaseListItem[]; error?: string } | null = await response.json().catch(() => null);
      if (!response.ok || !data?.releases) {
        throw new Error(data?.error ?? "Could not load new games.");
      }
      return data.releases;
    })
    .catch((error: unknown) => {
      pending = null;
      throw error;
    });
  return pending;
}

/** When this device last opened the New on Steam page (ISO time), or null. */
export function readSeenAt(): string | null {
  try {
    return window.localStorage.getItem(SEEN_KEY);
  } catch {
    return null; // private mode or storage turned off
  }
}

export function markSeenNow(): void {
  try {
    window.localStorage.setItem(SEEN_KEY, new Date().toISOString());
  } catch {
    // Nothing to remember it in; the badge just shows again next time.
  }
  window.dispatchEvent(new Event(STEAM_SEEN_EVENT));
}

/** Today as YYYY-MM-DD in UTC, the same calendar the daily job uses. */
export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
