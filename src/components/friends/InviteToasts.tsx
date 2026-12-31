"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/lib/client/auth";
import { loadSupabaseBrowser } from "@/lib/client/supabaseBrowser";
import { getGameInfo, isGameType } from "@/lib/games/catalog";

interface RoomInvite {
  id: number;
  from_name: string;
  room_code: string;
  game_type: string | null;
  created_at: string;
}

/** Invites older than this are stale: the room has probably moved on. */
const INVITE_MAX_AGE_MS = 10 * 60 * 1000;
const DISMISSED_KEY = "dismissed-room-invites";
const INVITE_COLUMNS = "id, from_name, room_code, game_type, created_at";

function loadDismissed(): Set<number> {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(DISMISSED_KEY) ?? "[]") as number[]);
  } catch {
    return new Set();
  }
}

function saveDismissed(ids: Set<number>) {
  try {
    sessionStorage.setItem(DISMISSED_KEY, JSON.stringify([...ids].slice(-50)));
  } catch {
    // Private mode: dismissals just last until the page reloads.
  }
}

function isFresh(invite: RoomInvite): boolean {
  return Date.now() - new Date(invite.created_at).getTime() < INVITE_MAX_AGE_MS;
}

/**
 * Live "come play" pop-ups for signed-in players. Browsers can read only invites sent to them
 * (RLS), so this listens to its own rows and nothing else.
 */
export function InviteToasts() {
  const { session } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [invites, setInvites] = useState<RoomInvite[]>([]);
  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) {
      return;
    }
    let isActive = true;
    let supabase: SupabaseClient | null = null;
    let channel: RealtimeChannel | null = null;
    const dismissed = loadDismissed();

    function add(incoming: RoomInvite[]) {
      const fresh = incoming.filter((invite) => isFresh(invite) && !dismissed.has(invite.id));
      if (fresh.length === 0) {
        return;
      }
      setInvites((current) => {
        const known = new Set(current.map((invite) => invite.id));
        // Newest first; one invite per room is enough.
        const merged = [...fresh.filter((invite) => !known.has(invite.id)), ...current];
        return merged.filter((invite, index) => merged.findIndex((other) => other.room_code === invite.room_code) === index);
      });
    }

    loadSupabaseBrowser()
      .then(async (client) => {
        if (!isActive) {
          return;
        }
        supabase = client;
        channel = client
          .channel(`invites-${userId}`)
          .on(
            "postgres_changes",
            { event: "INSERT", schema: "public", table: "room_invites", filter: `to_user=eq.${userId}` },
            (payload) => add([payload.new as RoomInvite]),
          )
          .subscribe();

        const since = new Date(Date.now() - INVITE_MAX_AGE_MS).toISOString();
        const { data } = await client
          .from("room_invites")
          .select(INVITE_COLUMNS)
          .gt("created_at", since)
          .order("created_at", { ascending: false })
          .limit(5);
        if (isActive && data) {
          add(data as RoomInvite[]);
        }
      })
      .catch(() => {
        // Invites are a nice extra; the rest of the site works without them.
      });

    return () => {
      isActive = false;
      setInvites([]);
      if (supabase && channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [userId]);

  function dismiss(id: number) {
    const dismissed = loadDismissed();
    dismissed.add(id);
    saveDismissed(dismissed);
    setInvites((current) => current.filter((invite) => invite.id !== id));
  }

  // No pop-up for the room you're already in.
  const shown = invites.filter((invite) => pathname !== `/room/${invite.room_code}`).slice(0, 3);
  if (!session || shown.length === 0) {
    return null;
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-50 flex flex-col items-center gap-2 px-3" aria-live="polite">
      {shown.map((invite) => {
        const game = invite.game_type && isGameType(invite.game_type) ? getGameInfo(invite.game_type) : null;
        return (
          <div
            key={invite.id}
            role="status"
            className="animate-pop-in pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl border border-accent bg-surface p-3 shadow-2xl"
          >
            <span className="text-2xl" aria-hidden>
              {game ? Array.from(game.icon)[0] : "🎮"}
            </span>
            <p className="min-w-0 flex-1 text-sm">
              <span className="font-semibold">{invite.from_name}</span> invited you to play
              {game ? ` ${game.name}` : ""}!
            </p>
            <Button
              className="shrink-0 px-3 py-1.5 text-xs"
              onClick={() => {
                dismiss(invite.id);
                router.push(`/room/${encodeURIComponent(invite.room_code)}`);
              }}
            >
              Join
            </Button>
            <button type="button" aria-label="Dismiss invite" className="-my-1 -mr-1 flex size-10 shrink-0 items-center justify-center rounded-lg text-muted hover:text-ink" onClick={() => dismiss(invite.id)}>
              ✕
            </button>
          </div>
        );
      })}
    </div>
  );
}
