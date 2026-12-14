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

/**
 * Loads the player's own secret view of the game (e.g. their hidden ships or their hand) and
 * reloads it whenever the room changes. A move's answer already carries the mover's new view,
 * so `seed` stores it straight away and the extra request is skipped.
 * `view` is null for spectators and games without a private view.
 */
export function usePrivateView(room: Room | null, player: PlayerCredentials | null, isEnabled: boolean) {
  const [loaded, setLoaded] = useState<LoadedView | null>(null);
  const code = room?.code;
  const version = room?.version;
  const isCurrent = Boolean(loaded && loaded.code === code && version !== undefined && loaded.version >= version);

  useEffect(() => {
    if (!isEnabled || !code || !player || version === undefined || isCurrent) {
      return;
    }

    let isActive = true;
    fetchPrivateView(code, player)
      .then((view) => {
        if (isActive) {
          setLoaded((previous) =>
            previous && previous.code === code && previous.version > version ? previous : { code, version, view },
          );
        }
      })
      .catch(() => {
        // Not fatal: the board just shows less until the next room update.
      });

    return () => {
      isActive = false;
    };
  }, [code, version, player, isEnabled, isCurrent]);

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
