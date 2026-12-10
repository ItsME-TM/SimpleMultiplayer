"use client";

import { useCallback, useEffect, useState } from "react";
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { loadSupabaseBrowser } from "@/lib/client/supabaseBrowser";
import { ROOM_COLUMNS, type Room } from "@/lib/rooms/types";

/**
 * Loads a room and keeps it live with Supabase Realtime.
 * Updates are applied only if their version is newer, so a slow realtime
 * message can never overwrite a fresher API response.
 */
export function useRoom(code: string) {
  const [room, setRoom] = useState<Room | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const applyRoomUpdate = useCallback((incoming: Room) => {
    setRoom((current) => {
      if (current && current.id === incoming.id && current.version > incoming.version) {
        return current;
      }
      return incoming;
    });
  }, []);

  useEffect(() => {
    let isActive = true;
    let supabase: SupabaseClient | null = null;
    let channel: RealtimeChannel | null = null;

    async function fetchRoom() {
      if (!supabase) {
        return;
      }
      const { data, error } = await supabase.from("rooms").select(ROOM_COLUMNS).eq("code", code).maybeSingle();
      if (!isActive) {
        return;
      }
      if (error) {
        setLoadError("Could not load the room. Check your connection.");
        return;
      }
      if (!data) {
        setLoadError("Room not found. It may have expired.");
        return;
      }
      setLoadError(null);
      applyRoomUpdate(data as unknown as Room);
    }

    // Phones pause background tabs; refresh when the player comes back.
    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        void fetchRoom();
      }
    }

    loadSupabaseBrowser()
      .then((client) => {
        if (!isActive) {
          return;
        }
        supabase = client;
        channel = client
          .channel(`room-${code}`)
          .on(
            "postgres_changes",
            { event: "UPDATE", schema: "public", table: "rooms", filter: `code=eq.${code}` },
            (payload) => applyRoomUpdate(payload.new as Room),
          )
          .subscribe((status) => {
            // Re-fetch after (re)connecting so we never miss an update made while offline.
            if (status === "SUBSCRIBED") {
              void fetchRoom();
            }
          });
        document.addEventListener("visibilitychange", handleVisibilityChange);
        void fetchRoom();
      })
      .catch(() => {
        if (isActive) {
          setLoadError("Could not connect. Check your connection and refresh.");
        }
      });

    return () => {
      isActive = false;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (supabase && channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [code, applyRoomUpdate]);

  const isLoading = room === null && loadError === null;
  return { room, isLoading, loadError, applyRoomUpdate };
}
