import type { GameType } from "@/lib/games/types";
import type { PlayerCredentials, Room } from "@/lib/rooms/types";
import { getAccessToken } from "./auth";
import { noteServerTime } from "./serverClock";

const FALLBACK_ERROR = "Something went wrong. Please try again.";

async function postJson(path: string, body: Record<string, unknown>, withLogin = false): Promise<Response> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const accessToken = withLogin ? await getAccessToken() : null;
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }
  const response = await fetch(path, { method: "POST", headers, body: JSON.stringify(body) });
  noteServerTime(response);
  return response;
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

/** The saved room after a move, and the mover's own secret view (e.g. their hand) or null. */
export interface MoveResult {
  room: Room;
  view: unknown;
}

/**
 * Network failures (no answer at all) come back as this message, so the player knows
 * the move didn't reach the server.
 */
export const CONNECTION_ERROR = "Couldn't reach the server. Check your connection.";

export async function sendMove(code: string, player: PlayerCredentials, move: unknown): Promise<MoveResult> {
  let response: Response;
  try {
    response = await postJson(roomPath(code, "move"), { player, move });
  } catch {
    throw new Error(CONNECTION_ERROR);
  }
  const data: { room?: Room; view?: unknown; error?: string } | null = await response.json().catch(() => null);
  if (!response.ok || !data?.room) {
    throw new Error(data?.error ?? FALLBACK_ERROR);
  }
  return { room: data.room, view: data.view ?? null };
}

/** Gives up a two-player game; the other player wins. */
export function resignGame(code: string, player: PlayerCredentials): Promise<Room> {
  return postRoomAction(roomPath(code, "resign"), { player });
}

/** Claims the win when the other player hasn't moved for a while. */
export function claimTimeoutWin(code: string, player: PlayerCredentials): Promise<Room> {
  return postRoomAction(roomPath(code, "claim"), { player });
}

/** Leaves the room for good (giving up a two-player game that is still running). */
export function leaveRoom(code: string, player: PlayerCredentials): Promise<Room> {
  return postRoomAction(roomPath(code, "leave"), { player });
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

/** The room for this code, or null when it doesn't exist (or has expired). Throws on network trouble. */
export async function fetchRoom(code: string): Promise<Room | null> {
  const response = await fetch(`/api/rooms/${encodeURIComponent(code)}`, { cache: "no-store" });
  if (response.status === 404) {
    return null;
  }
  const data: { room?: Room; error?: string } | null = await response.json().catch(() => null);
  if (!response.ok || !data?.room) {
    throw new Error(data?.error ?? FALLBACK_ERROR);
  }
  return data.room;
}
