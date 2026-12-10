import type { GameType } from "@/lib/games/types";

export type RoomStatus = "waiting" | "playing" | "finished";

/** Public info about a player. The player's secret token is never stored here. */
export interface RoomPlayer {
  id: string;
  name: string;
  /** Store avatar id, for signed-in players. */
  avatar?: string;
}

/** Shape of a row in the public `rooms` table. `state` is the game's own state object. */
export interface Room<TState = unknown> {
  id: string;
  code: string;
  game_type: GameType;
  status: RoomStatus;
  players: RoomPlayer[];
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
export const PLAYER_NAME_MAX_LENGTH = 20;

/** Room columns the app reads. Kept in one place so selects stay in sync with the Room type. */
export const ROOM_COLUMNS = "id, code, game_type, status, players, state, version, created_at, updated_at";

export function normalizeRoomCode(rawCode: string): string {
  return rawCode.trim().toUpperCase();
}
