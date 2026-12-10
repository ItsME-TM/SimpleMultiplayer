"use client";

import { useEffect, useState } from "react";
import { fetchPrivateView } from "@/lib/client/roomsApi";
import type { PlayerCredentials, Room } from "@/lib/rooms/types";

/**
 * Loads the player's own secret view of the game (e.g. their hidden ships) and reloads it
 * whenever the room changes. Returns null for spectators and games without a private view.
 */
export function usePrivateView(room: Room | null, player: PlayerCredentials | null, isEnabled: boolean): unknown {
  const [view, setView] = useState<unknown>(null);
  const code = room?.code;
  const version = room?.version;

  useEffect(() => {
    if (!isEnabled || !code || !player) {
      return;
    }

    let isActive = true;
    fetchPrivateView(code, player)
      .then((loadedView) => {
        if (isActive) {
          setView(loadedView);
        }
      })
      .catch(() => {
        // Not fatal: the board just shows less until the next room update.
      });

    return () => {
      isActive = false;
    };
  }, [code, version, player, isEnabled]);

  return isEnabled ? view : null;
}
