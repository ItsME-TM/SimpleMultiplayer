import type { SupabaseClient } from "@supabase/supabase-js";

let clientPromise: Promise<SupabaseClient> | null = null;

/**
 * The browser's Supabase client (publishable key). RLS only lets it read rooms, emotes and
 * the signed-in user's own profile; it also keeps the user's login session.
 * The Supabase library is loaded on demand, so it stays out of the page's first download
 * and the room page can render while it loads.
 */
export function loadSupabaseBrowser(): Promise<SupabaseClient> {
  if (clientPromise) {
    return clientPromise;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!supabaseUrl || !publishableKey) {
    return Promise.reject(
      new Error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. See .env.example."),
    );
  }

  clientPromise = import("@supabase/supabase-js").then(({ createClient }) =>
    createClient(supabaseUrl, publishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
    }),
  );
  // Let a later call retry if the download failed (e.g. a flaky connection).
  clientPromise.catch(() => {
    clientPromise = null;
  });
  return clientPromise;
}

/** True when this browser may have a saved login, so the Supabase library is worth loading. */
export function mightHaveSession(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  if (new URLSearchParams(window.location.search).has("code")) {
    return true; // Coming back from a sign-in link or Google.
  }
  for (let index = 0; index < window.localStorage.length; index++) {
    const key = window.localStorage.key(index);
    if (key?.startsWith("sb-") && key.endsWith("-auth-token")) {
      return true;
    }
  }
  return false;
}
