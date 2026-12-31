"use client";

import { useEffect, useRef, useState } from "react";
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

/** Latest emote per seat, for the player cards. */
export type SeatEmotes = Partial<Record<Seat, ShownEmote>>;

/** Latest emote per player id. */
export type PlayerEmotes = Partial<Record<string, ShownEmote>>;

interface EmoteRow {
  id: number;
  /** The sender's position among the room's members. */
  seat: Seat;
  emote_id: string;
}

/**
 * Live emotes for a room: the latest one from each member, shown for a few seconds.
 * A row names the sender by their position among the members when it was sent, so it is turned
 * into their player id as it arrives. That way an emote stays on the right person even if
 * someone leaves and the positions shift while it is showing.
 */
export function useRoomEmotes(roomId: string | undefined, memberIds: readonly string[]) {
  const [emotes, setEmotes] = useState<PlayerEmotes>({});
  const memberIdsRef = useRef(memberIds);
  useEffect(() => {
    memberIdsRef.current = memberIds;
  }, [memberIds]);

  useEffect(() => {
    if (!roomId) {
      return;
    }

    let isActive = true;
    let supabase: SupabaseClient | null = null;
    let channel: RealtimeChannel | null = null;
    const timers = new Set<ReturnType<typeof setTimeout>>();

    function show(row: EmoteRow) {
      const playerId = memberIdsRef.current[row.seat];
      if (!playerId) {
        return;
      }
      const shown = { emoteId: row.emote_id, key: row.id };
      setEmotes((current) => ({ ...current, [playerId]: shown }));
      const timer = setTimeout(() => {
        timers.delete(timer);
        setEmotes((current) => (current[playerId]?.key === shown.key ? { ...current, [playerId]: undefined } : current));
      }, EMOTE_VISIBLE_MS);
      timers.add(timer);
    }

    loadSupabaseBrowser()
      .then(async (client) => {
        // Close the last visit's channel if it is still closing, or this one would attach to it.
        const topic = `room-emotes-${roomId}`;
        await Promise.all(
          client
            .getChannels()
            .filter((existing) => existing.topic === `realtime:${topic}`)
            .map((existing) => client.removeChannel(existing)),
        );
        if (!isActive) {
          return;
        }
        supabase = client;
        channel = client
          .channel(topic)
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
