"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { createSecretToken, createUuid } from "@/lib/client/randomId";
import type { PlayerCredentials } from "@/lib/rooms/types";

const STORAGE_KEY = "simple-multiplayer:player";
const CHANGE_EVENT = "simple-multiplayer:player-changed";
// Returned during server rendering so we can tell "not loaded yet" apart from "no player saved".
const SERVER_SNAPSHOT = "__server__";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function getSnapshot(): string | null {
  return window.localStorage.getItem(STORAGE_KEY);
}

function getServerSnapshot(): string {
  return SERVER_SNAPSHOT;
}

function parseStoredPlayer(rawValue: string | null): PlayerCredentials | null {
  if (!rawValue || rawValue === SERVER_SNAPSHOT) {
    return null;
  }

  try {
    const parsed = JSON.parse(rawValue) as Partial<PlayerCredentials>;
    if (typeof parsed.id === "string" && typeof parsed.token === "string" && typeof parsed.name === "string") {
      return { id: parsed.id, token: parsed.token, name: parsed.name };
    }
  } catch {
    // Corrupt value: treat as no player.
  }
  return null;
}

/**
 * The local player's identity, kept in localStorage so a page refresh keeps your seat.
 * The id and token are created once; only the name changes.
 */
export function usePlayer() {
  const rawValue = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const player = useMemo(() => parseStoredPlayer(rawValue), [rawValue]);
  const isLoaded = rawValue !== SERVER_SNAPSHOT;

  const savePlayerName = useCallback((name: string): PlayerCredentials => {
    const existing = parseStoredPlayer(getSnapshot());
    const updated: PlayerCredentials = {
      id: existing?.id ?? createUuid(),
      token: existing?.token ?? createSecretToken(),
      name: name.trim(),
    };

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event(CHANGE_EVENT));
    return updated;
  }, []);

  return { player, isLoaded, savePlayerName };
}
