"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchPrivateView } from "@/lib/client/roomsApi";
import type { PlayerCredentials, Room } from "@/lib/rooms/types";

interface LoadedView {
  code: string;
  /** The room version this view belongs to (or a later one). */
  version: number;
  view: unknown;
}

/** Waits between tries after a failed load: 1s, 2s, 4s, then every 15s at most. */
const RETRY_BASE_MS = 1000;
const RETRY_MAX_MS = 15000;

/**
 * Loads the player's own secret view of the game (e.g. their hidden ships or their hand) and
 * reloads it whenever the room changes. A move's answer already carries the mover's new view,
 * so `seed` stores it straight away and the extra request is skipped.
 * A failed load is tried again (with a growing wait, and at once when the phone comes back to
 * the app or back online), so a hand never stays empty until the next move.
 * `view` is null for spectators and games without a private view.
 */
export function usePrivateView(room: Room | null, player: PlayerCredentials | null, isEnabled: boolean) {
  const [loaded, setLoaded] = useState<LoadedView | null>(null);
  /** Bumped to load again after a failure. */
  const [retry, setRetry] = useState(0);
  const code = room?.code;
  const version = room?.version;
  const isCurrent = Boolean(loaded && loaded.code === code && version !== undefined && loaded.version >= version);

  useEffect(() => {
    if (!isEnabled || !code || !player || version === undefined || isCurrent) {
      return;
    }

    let isActive = true;
    let retryTimer: number | undefined;
    const tryAgain = () => {
      if (isActive) {
        setRetry((count) => count + 1);
      }
    };
    const handleBack = () => {
      if (document.visibilityState === "visible") {
        tryAgain();
      }
    };

    fetchPrivateView(code, player)
      .then((view) => {
        if (isActive) {
          setLoaded((previous) =>
            previous && previous.code === code && previous.version > version ? previous : { code, version, view },
          );
        }
      })
      .catch(() => {
        if (!isActive) {
          return;
        }
        // Try again soon, and straight away when the app comes back to the screen or online.
        const waitMs = Math.min(RETRY_BASE_MS * 2 ** Math.min(retry, 4), RETRY_MAX_MS);
        retryTimer = window.setTimeout(tryAgain, waitMs);
        document.addEventListener("visibilitychange", handleBack);
        window.addEventListener("online", tryAgain);
      });

    return () => {
      isActive = false;
      window.clearTimeout(retryTimer);
      document.removeEventListener("visibilitychange", handleBack);
      window.removeEventListener("online", tryAgain);
    };
  }, [code, version, player, isEnabled, isCurrent, retry]);

  /** Stores a view that came with a move's answer, for that room version. */
  const seed = useCallback((seedCode: string, seedVersion: number, view: unknown) => {
    setLoaded((previous) =>
      previous && previous.code === seedCode && previous.version >= seedVersion ? previous : { code: seedCode, version: seedVersion, view },
    );
  }, []);

  const isShown = isEnabled && loaded !== null && loaded.code === code;
  return {
    view: isShown ? loaded.view : null,
    /** The room version the shown view belongs to, or null when none is loaded. */
    version: isShown ? loaded.version : null,
    seed,
  };
}
