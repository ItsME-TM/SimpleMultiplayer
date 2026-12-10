import type { SupabaseClient } from "@supabase/supabase-js";

let clientPromise: Promise<SupabaseClient> | null = null;

/**
 * Read-only client for the browser (publishable key). RLS only allows reading rooms.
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
      auth: { persistSession: false, autoRefreshToken: false },
    }),
  );
  // Let a later call retry if the download failed (e.g. a flaky connection).
  clientPromise.catch(() => {
    clientPromise = null;
  });
  return clientPromise;
}
