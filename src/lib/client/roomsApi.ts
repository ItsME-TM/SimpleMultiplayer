import type { GameType } from "@/lib/games/types";
import type { PlayerCredentials, Room } from "@/lib/rooms/types";
import { getAccessToken } from "./auth";

const FALLBACK_ERROR = "Something went wrong. Please try again.";

async function postJson(path: string, body: Record<string, unknown>, withLogin = false): Promise<Response> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const accessToken = withLogin ? await getAccessToken() : null;
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }
  return fetch(path, { method: "POST", headers, body: JSON.stringify(body) });
}

/** `withLogin` sends the signed-in user's token so the seat earns coins and shows their avatar. */
async function postRoomAction(path: string, body: Record<string, unknown>, withLogin = false): Promise<Room> {
  const response = await postJson(path, body, withLogin);

  const data: { room?: Room; error?: string } | null = await response.json().catch(() => null);
  if (!response.ok || !data?.room) {
    throw new Error(data?.error ?? FALLBACK_ERROR);
  }
  return data.room;
}

function roomPath(code: string, action: string): string {
  return `/api/rooms/${encodeURIComponent(code)}/${action}`;
}

/** `gameType` null opens a lobby room where friends pick games together. */
export function createRoom(gameType: GameType | null, player: PlayerCredentials): Promise<Room> {
  return postRoomAction("/api/rooms", { gameType, player }, true);
}

/** Starts a game in the room. `playerIds` picks who plays; omit it to seat everyone. */
export function startGame(code: string, player: PlayerCredentials, gameType: GameType, playerIds?: string[]): Promise<Room> {
  return postRoomAction(roomPath(code, "start"), { player, gameType, playerIds });
}

export function returnToLobby(code: string, player: PlayerCredentials): Promise<Room> {
  return postRoomAction(roomPath(code, "lobby"), { player });
}

export function joinRoom(code: string, player: PlayerCredentials): Promise<Room> {
  return postRoomAction(roomPath(code, "join"), { player }, true);
}

export function sendMove(code: string, player: PlayerCredentials, move: unknown): Promise<Room> {
  return postRoomAction(roomPath(code, "move"), { player, move });
}

export function requestRematch(code: string, player: PlayerCredentials): Promise<Room> {
  return postRoomAction(roomPath(code, "rematch"), { player });
}

/** Loads the caller's own secret view of the game (only games with hasPrivateView have one). */
export async function fetchPrivateView(code: string, player: PlayerCredentials): Promise<unknown> {
  const response = await postJson(roomPath(code, "private"), { player });

  const data: { view?: unknown; error?: string } | null = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new Error(data?.error ?? FALLBACK_ERROR);
  }
  return data.view ?? null;
}

export async function sendEmote(code: string, player: PlayerCredentials, emoteId: string): Promise<void> {
  const response = await postJson(roomPath(code, "emote"), { player, emoteId });
  if (!response.ok) {
    const data: { error?: string } | null = await response.json().catch(() => null);
    throw new Error(data?.error ?? FALLBACK_ERROR);
  }
}
