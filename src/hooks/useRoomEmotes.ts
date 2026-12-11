"use client";

import { useEffect, useState } from "react";
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { loadSupabaseBrowser } from "@/lib/client/supabaseBrowser";
import type { Seat } from "@/lib/games/types";

/** How long an emote bubble stays on screen. */
const EMOTE_VISIBLE_MS = 3500;

export interface ShownEmote {
  emoteId: string;
  /** Unique per emote sent, so sending the same emote twice replays the animation. */
  key: number;
}

/** Latest emote per position (member index as sent; RoomView maps it to game seats). */
export type SeatEmotes = Partial<Record<Seat, ShownEmote>>;

interface EmoteRow {
  id: number;
  /** The sender's position among the room's members. */
  seat: Seat;
  emote_id: string;
}

/** Live emotes for a room: the latest one from each member, shown for a few seconds. */
export function useRoomEmotes(roomId: string | undefined) {
  const [emotes, setEmotes] = useState<SeatEmotes>({});

  useEffect(() => {
    if (!roomId) {
      return;
    }

    let isActive = true;
    let supabase: SupabaseClient | null = null;
    let channel: RealtimeChannel | null = null;
    const timers = new Set<ReturnType<typeof setTimeout>>();

    function show(row: EmoteRow) {
      const shown = { emoteId: row.emote_id, key: row.id };
      setEmotes((current) => ({ ...current, [row.seat]: shown }));
      const timer = setTimeout(() => {
        timers.delete(timer);
        setEmotes((current) => (current[row.seat]?.key === shown.key ? { ...current, [row.seat]: undefined } : current));
      }, EMOTE_VISIBLE_MS);
      timers.add(timer);
    }

    loadSupabaseBrowser()
      .then((client) => {
        if (!isActive) {
          return;
        }
        supabase = client;
        channel = client
          .channel(`room-emotes-${roomId}`)
          .on(
            "postgres_changes",
            { event: "INSERT", schema: "public", table: "room_emotes", filter: `room_id=eq.${roomId}` },
            (payload) => show(payload.new as EmoteRow),
          )
          .subscribe();
      })
      .catch(() => {
        // Emotes are a nice extra; the game still works without them.
      });

    return () => {
      isActive = false;
      timers.forEach(clearTimeout);
      if (supabase && channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [roomId]);

  return emotes;
}
