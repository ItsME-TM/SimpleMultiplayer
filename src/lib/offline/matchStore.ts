"use client";

import { useMemo, useSyncExternalStore } from "react";
import { getOfflineGame } from "./games";
import { LOCAL_MATCH_STORAGE_KEY, parseSavedMatch, type LocalMatch } from "./localMatch";

/**
 * The offline match is kept in localStorage, so closing the app (or the phone locking) never
 * loses a game in progress. One match at a time.
 */
const CHANGE_EVENT = "simple-multiplayer:offline-match-changed";
const SERVER_SNAPSHOT = "__server__";

/** Used instead of localStorage when it can't be written (some private browsing modes). */
let memoryCopy: string | null = null;
let storageFailed = false;

function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function getSnapshot(): string | null {
  if (storageFailed) {
    return memoryCopy;
  }
  try {
    return window.localStorage.getItem(LOCAL_MATCH_STORAGE_KEY);
  } catch {
    return memoryCopy;
  }
}

function getServerSnapshot(): string {
  return SERVER_SNAPSHOT;
}

export function saveLocalMatch(match: LocalMatch | null) {
  memoryCopy = match ? JSON.stringify(match) : null;
  try {
    if (match) {
      window.localStorage.setItem(LOCAL_MATCH_STORAGE_KEY, memoryCopy as string);
    } else {
      window.localStorage.removeItem(LOCAL_MATCH_STORAGE_KEY);
    }
    storageFailed = false;
  } catch {
    // Private browsing or a full disk: the game still plays from memory, it just isn't kept.
    storageFailed = true;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** The saved match (null when none), and whether storage has been read yet. */
export function useSavedMatch(): { match: LocalMatch | null; isLoaded: boolean } {
  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const match = useMemo(
    () => (raw === SERVER_SNAPSHOT ? null : parseSavedMatch(raw, (type) => getOfflineGame(type) !== null)),
    [raw],
  );
  return { match, isLoaded: raw !== SERVER_SNAPSHOT };
}
