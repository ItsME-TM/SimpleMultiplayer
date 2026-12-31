"use client";

import { useCallback, useEffect, useState } from "react";
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { loadSupabaseBrowser } from "@/lib/client/supabaseBrowser";
import { fetchRoom } from "@/lib/client/roomsApi";
import type { Room } from "@/lib/rooms/types";

/**
 * Loads a room through our API and keeps it live with Supabase Realtime.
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

    async function loadRoom() {
      let loaded: Room | null;
      try {
        loaded = await fetchRoom(code);
      } catch {
        if (isActive) {
          setLoadError("Could not load the room. Check your connection.");
        }
        return;
      }
      if (!isActive) {
        return;
      }
      if (!loaded) {
        setLoadError("Room not found. It may have expired.");
        return;
      }
      setLoadError(null);
      applyRoomUpdate(loaded);
    }

    // Phones pause background tabs; refresh when the player comes back.
    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        void loadRoom();
      }
    }

    loadSupabaseBrowser()
      .then(async (client) => {
        // A quick leave-and-come-back can find the last visit's channel still closing. Joining a
        // channel with the same name would then attach to it and get no updates, so close it first.
        const topic = `room-${code}`;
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
          // The database announces each save of this room here (only to people who know its code),
          // and the room itself is then loaded through our API.
          .on("broadcast", { event: "changed" }, () => void loadRoom())
          // Older databases send the row itself instead; harmless once rooms are private.
          .on(
            "postgres_changes",
            { event: "UPDATE", schema: "public", table: "rooms", filter: `code=eq.${code}` },
            (payload) => applyRoomUpdate(payload.new as Room),
          )
          .subscribe((status) => {
            // Re-fetch after (re)connecting so we never miss an update made while offline.
            if (status === "SUBSCRIBED") {
              void loadRoom();
            }
          });
        document.addEventListener("visibilitychange", handleVisibilityChange);
        void loadRoom();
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
