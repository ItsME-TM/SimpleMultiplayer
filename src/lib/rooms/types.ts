import type { GameType } from "@/lib/games/types";
import type { PlayerLook } from "@/lib/store/account";

/**
 * lobby    : friends are gathered in the room, picking the next game (no game running).
 * waiting  : a game is picked and waiting for enough players to take a seat.
 * playing / finished : a game is running / over.
 */
export type RoomStatus = "lobby" | "waiting" | "playing" | "finished";

/** Public info about a player. The player's secret token is never stored here. */
export interface RoomPlayer extends PlayerLook {
  id: string;
  name: string;
  /** Store avatar id, for signed-in players. */
  avatar?: string;
}

/**
 * Shape of a row in the public `rooms` table. `state` is the game's own state object.
 *
 * `members` is everyone in the room (up to MAX_ROOM_MEMBERS). `players` are the seats of the
 * current game, in seat order: a subset of the members. Members who aren't seated watch.
 * Rooms made before lobbies existed have no members saved; use `roomMembers()` to read them.
 */
export interface Room<TState = unknown> {
  id: string;
  code: string;
  /** The current (or last) game. null in a fresh lobby where no game was picked yet. */
  game_type: GameType | null;
  status: RoomStatus;
  players: RoomPlayer[];
  members?: RoomPlayer[];
  state: TState;
  version: number;
  created_at: string;
  updated_at: string;
}

/** What the browser sends to prove who it is. */
export interface PlayerCredentials {
  id: string;
  name: string;
  token: string;
}

export const ROOM_CODE_LENGTH = 6;
/** Most people that can be in one room (seated or watching). */
export const MAX_ROOM_MEMBERS = 8;
export const PLAYER_NAME_MAX_LENGTH = 20;

/** Room columns the app reads. Kept in one place so selects stay in sync with the Room type. */
export const ROOM_COLUMNS = "id, code, game_type, status, players, members, state, version, created_at, updated_at";

/** Everyone in the room. Older rooms only saved the seated players. */
export function roomMembers(room: Pick<Room, "players" | "members">): RoomPlayer[] {
  return room.members && room.members.length > 0 ? room.members : room.players;
}

export function normalizeRoomCode(rawCode: string): string {
  return rawCode.trim().toUpperCase();
}
