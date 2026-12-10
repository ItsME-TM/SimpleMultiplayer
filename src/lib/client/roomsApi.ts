import type { GameType } from "@/lib/games/types";
import type { PlayerCredentials, Room } from "@/lib/rooms/types";

const FALLBACK_ERROR = "Something went wrong. Please try again.";

async function postRoomAction(path: string, body: Record<string, unknown>): Promise<Room> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data: { room?: Room; error?: string } | null = await response.json().catch(() => null);
  if (!response.ok || !data?.room) {
    throw new Error(data?.error ?? FALLBACK_ERROR);
  }
  return data.room;
}

function roomPath(code: string, action: string): string {
  return `/api/rooms/${encodeURIComponent(code)}/${action}`;
}

export function createRoom(gameType: GameType, player: PlayerCredentials): Promise<Room> {
  return postRoomAction("/api/rooms", { gameType, player });
}

export function joinRoom(code: string, player: PlayerCredentials): Promise<Room> {
  return postRoomAction(roomPath(code, "join"), { player });
}

export function sendMove(code: string, player: PlayerCredentials, move: unknown): Promise<Room> {
  return postRoomAction(roomPath(code, "move"), { player, move });
}

export function requestRematch(code: string, player: PlayerCredentials): Promise<Room> {
  return postRoomAction(roomPath(code, "rematch"), { player });
}

/** Loads the caller's own secret view of the game (only games with hasPrivateView have one). */
export async function fetchPrivateView(code: string, player: PlayerCredentials): Promise<unknown> {
  const response = await fetch(roomPath(code, "private"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ player }),
  });

  const data: { view?: unknown; error?: string } | null = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new Error(data?.error ?? FALLBACK_ERROR);
  }
  return data.view ?? null;
}
