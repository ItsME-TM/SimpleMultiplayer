"use client";

import { useSyncExternalStore } from "react";
import type { Session } from "@supabase/supabase-js";
import type { Account } from "@/lib/store/account";
import type { CosmeticSlot } from "@/lib/store/catalog";
import { loadSupabaseBrowser, mightHaveSession } from "./supabaseBrowser";

/**
 * Login state shared by the whole app. Guests never download the Supabase library
 * just for this: it loads only when a saved login might exist or the player signs in.
 */
export interface AuthSnapshot {
  isLoaded: boolean;
  session: Session | null;
  account: Account | null;
}

const FALLBACK_ERROR = "Something went wrong. Please try again.";
const SERVER_SNAPSHOT: AuthSnapshot = { isLoaded: false, session: null, account: null };

let snapshot: AuthSnapshot = SERVER_SNAPSHOT;
let started = false;
let listening: Promise<void> | null = null;
const listeners = new Set<() => void>();

function setSnapshot(next: Partial<AuthSnapshot>) {
  snapshot = { ...snapshot, ...next };
  listeners.forEach((listener) => listener());
}

/** Loads the Supabase client and follows sign-in / sign-out events (once). */
function startListening(): Promise<void> {
  if (listening) {
    return listening;
  }
  listening = loadSupabaseBrowser()
    .then(async (client) => {
      client.auth.onAuthStateChange((_event, session) => {
        const userChanged = session?.user.id !== snapshot.session?.user.id;
        setSnapshot({ isLoaded: true, session, account: userChanged ? null : snapshot.account });
        if (session && userChanged) {
          // Outside the auth callback, as Supabase recommends.
          setTimeout(() => void refreshAccount(), 0);
        }
      });
      const { data } = await client.auth.getSession();
      if (!snapshot.isLoaded || data.session?.user.id !== snapshot.session?.user.id) {
        setSnapshot({ isLoaded: true, session: data.session });
        if (data.session) {
          void refreshAccount();
        }
      }
    })
    .catch(() => {
      listening = null;
      setSnapshot({ isLoaded: true, session: null });
    });
  return listening;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!started) {
    started = true;
    if (mightHaveSession()) {
      void startListening();
    } else {
      queueMicrotask(() => setSnapshot({ isLoaded: true }));
    }
  }
  return () => listeners.delete(listener);
}

export function useAuth(): AuthSnapshot {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => SERVER_SNAPSHOT,
  );
}

/** The current access token, or null for guests. Sent to the server to link a room seat to the account. */
export async function getAccessToken(): Promise<string | null> {
  if (!listening && !snapshot.session) {
    return null;
  }
  await startListening();
  const client = await loadSupabaseBrowser();
  const { data } = await client.auth.getSession();
  return data.session?.access_token ?? null;
}

async function accountRequest(method: "GET" | "POST" | "PATCH", path: string, body?: unknown): Promise<Account> {
  const accessToken = await getAccessToken();
  if (!accessToken) {
    throw new Error("Please sign in first.");
  }
  const response = await fetch(path, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data: { account?: Account; error?: string } | null = await response.json().catch(() => null);
  if (!response.ok || !data?.account) {
    throw new Error(data?.error ?? FALLBACK_ERROR);
  }
  setSnapshot({ account: data.account });
  return data.account;
}

/** Waits between tries when the account fails to load: 2s, 4s, 8s, then every 30s at most. */
const ACCOUNT_RETRY_BASE_MS = 2000;
const ACCOUNT_RETRY_MAX_MS = 30000;
let accountRetries = 0;
let accountRetryTimer: ReturnType<typeof setTimeout> | null = null;
let watchingForReturn = false;

/** Signed in but no account loaded yet: coins show "…" and the store is greyed out. */
function isMissingAccount(): boolean {
  return snapshot.session !== null && snapshot.account === null;
}

/**
 * Tries loading the account again later, and at once when the phone comes back to the app or
 * back online, so one failed request doesn't leave coins and the store blank until a reload.
 */
function scheduleAccountRetry() {
  if (typeof window === "undefined" || !isMissingAccount() || accountRetryTimer) {
    return;
  }
  const waitMs = Math.min(ACCOUNT_RETRY_BASE_MS * 2 ** Math.min(accountRetries, 4), ACCOUNT_RETRY_MAX_MS);
  accountRetries += 1;
  accountRetryTimer = setTimeout(() => {
    accountRetryTimer = null;
    if (isMissingAccount()) {
      void refreshAccount();
    }
  }, waitMs);

  if (!watchingForReturn) {
    watchingForReturn = true;
    const retryNow = () => {
      if (isMissingAccount() && (typeof document === "undefined" || document.visibilityState === "visible")) {
        void refreshAccount();
      }
    };
    document.addEventListener("visibilitychange", retryNow);
    window.addEventListener("online", retryNow);
  }
}

export async function refreshAccount(): Promise<Account | null> {
  try {
    const account = await accountRequest("GET", "/api/me");
    accountRetries = 0;
    return account;
  } catch {
    scheduleAccountRetry();
    return null;
  }
}

export function buyStoreItem(itemId: string): Promise<Account> {
  return accountRequest("POST", "/api/store/buy", { itemId });
}

export function equipAvatar(avatar: string): Promise<Account> {
  return accountRequest("PATCH", "/api/me", { avatar });
}

/** Wears a frame, name effect or badge, or takes it off with null. */
export function equipCosmetic(slot: CosmeticSlot, itemId: string | null): Promise<Account> {
  return accountRequest("PATCH", "/api/me", { slot, itemId });
}

/** Changes the name shown on leaderboards and to friends. */
export function setDisplayName(displayName: string): Promise<Account> {
  return accountRequest("PATCH", "/api/me", { displayName });
}

/** Takes today's login reward. Returns the coins paid; the account (coins, streak) updates everywhere. */
export async function claimDailyReward(): Promise<number> {
  const accessToken = await getAccessToken();
  if (!accessToken) {
    throw new Error("Please sign in first.");
  }
  const response = await fetch("/api/daily", { method: "POST", headers: { Authorization: `Bearer ${accessToken}` } });
  const data: { account?: Account; reward?: number; error?: string } | null = await response.json().catch(() => null);
  if (!response.ok || !data?.account) {
    // e.g. already claimed in another tab: show the real state.
    void refreshAccount();
    throw new Error(data?.error ?? FALLBACK_ERROR);
  }
  setSnapshot({ account: data.account });
  return data.reward ?? 0;
}

function errorMessage(error: { message: string } | null): void {
  if (error) {
    throw new Error(error.message);
  }
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  await startListening();
  const client = await loadSupabaseBrowser();
  const { error } = await client.auth.signInWithPassword({ email, password });
  errorMessage(error);
}

/** Returns true when the account is ready, false when Supabase emailed a confirmation link first. */
export async function signUpWithEmail(email: string, password: string): Promise<boolean> {
  await startListening();
  const client = await loadSupabaseBrowser();
  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${window.location.origin}/account` },
  });
  errorMessage(error);
  return Boolean(data.session);
}

// Google login is turned off for now (email only). To re-enable: un-comment this function, then the
// import and the "Continue with Google" button in src/components/account/AccountView.tsx. Supabase also
// needs the Google provider enabled with a web OAuth client id/secret (see README step 4).
// export async function signInWithGoogle(): Promise<void> {
//   await startListening();
//   const client = await loadSupabaseBrowser();
//   const { error } = await client.auth.signInWithOAuth({
//     provider: "google",
//     options: { redirectTo: `${window.location.origin}/account` },
//   });
//   errorMessage(error);
// }

export async function signOut(): Promise<void> {
  const client = await loadSupabaseBrowser();
  // Stop this device's notifications first, so a shared phone never gets the last player's.
  const { data } = await client.auth.getSession();
  await import("./push")
    .then((push) => push.turnOffThisDevice(data.session?.access_token))
    .catch(() => undefined);
  await client.auth.signOut();
  setSnapshot({ session: null, account: null });
}
