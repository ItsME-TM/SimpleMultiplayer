import "server-only";
import { after } from "next/server";
import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { getGameEngine } from "@/lib/games/engines";
import { otherSeat, PLAYER_COUNT } from "@/lib/games/shared";
import type { BaseGameState, GameType, Seat } from "@/lib/games/types";
import {
  normalizeRoomCode,
  PLAYER_NAME_MAX_LENGTH,
  ROOM_CODE_LENGTH,
  ROOM_COLUMNS,
  type PlayerCredentials,
  type Room,
  type RoomPlayer,
  type RoomStatus,
} from "@/lib/rooms/types";
import { COINS_FOR_DRAW, COINS_FOR_WIN, getStoreItem } from "@/lib/store/catalog";
import { getAvatarForUser, userOwnsItem } from "./accountService";
import { RoomError } from "./roomError";
import { getSupabaseAdmin } from "./supabaseAdmin";

// No 0/O or 1/I so codes are easy to read out loud.
const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_CODE_ATTEMPTS = 5;
const MAX_SAVE_ATTEMPTS = 4;
const STALE_ROOM_AGE_MS = 24 * 60 * 60 * 1000;
const MIN_TOKEN_LENGTH = 16;
const MAX_TOKEN_LENGTH = 128;
const UNIQUE_VIOLATION_CODE = "23505";
const EMOTE_COOLDOWN_MS = 1500;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface RoomPrivateData {
  player_tokens: Record<string, string>;
  /** playerId -> Supabase Auth user id, for signed-in players only. */
  player_users: Record<string, string> | null;
  secret: unknown;
}

/** Coins to give when a game ends (applied by the database in the same save). */
interface CoinAward {
  user_id: string;
  amount: number;
  reason: "win" | "draw";
}

interface LoadedRoom {
  room: Room<BaseGameState>;
  privateData: RoomPrivateData;
}

/** The full set of values a room update writes (public + private). */
interface RoomUpdate {
  status: RoomStatus;
  players: RoomPlayer[];
  state: BaseGameState;
  playerTokens: Record<string, string>;
  playerUsers: Record<string, string>;
  secret: unknown;
  awards?: CoinAward[];
}

// ---------------------------------------------------------------------------
// Validation & token helpers
// ---------------------------------------------------------------------------

export function parsePlayerCredentials(rawPlayer: unknown): PlayerCredentials {
  if (typeof rawPlayer !== "object" || rawPlayer === null) {
    throw new RoomError("Missing player details.", 400);
  }

  const { id, name, token } = rawPlayer as Record<string, unknown>;

  if (typeof id !== "string" || !UUID_PATTERN.test(id)) {
    throw new RoomError("Invalid player id.", 400);
  }
  if (typeof token !== "string" || token.length < MIN_TOKEN_LENGTH || token.length > MAX_TOKEN_LENGTH) {
    throw new RoomError("Invalid player token.", 400);
  }
  if (typeof name !== "string") {
    throw new RoomError("Please enter your name.", 400);
  }

  const trimmedName = name.trim();
  if (trimmedName.length === 0 || trimmedName.length > PLAYER_NAME_MAX_LENGTH) {
    throw new RoomError(`Name must be 1-${PLAYER_NAME_MAX_LENGTH} characters.`, 400);
  }

  return { id, token, name: trimmedName };
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function tokenMatchesHash(token: string, storedHash: string): boolean {
  const givenHash = Buffer.from(hashToken(token), "hex");
  const expectedHash = Buffer.from(storedHash, "hex");
  if (givenHash.length !== expectedHash.length) {
    return false;
  }
  return timingSafeEqual(givenHash, expectedHash);
}

function generateRoomCode(): string {
  let code = "";
  for (let index = 0; index < ROOM_CODE_LENGTH; index++) {
    code += ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

/** Finds the player's seat and checks their token. Throws if they are not in the room. */
function requireSeat(loaded: LoadedRoom, player: PlayerCredentials): Seat {
  const seatIndex = loaded.room.players.findIndex((roomPlayer) => roomPlayer.id === player.id);
  if (seatIndex === -1) {
    throw new RoomError("You are not a player in this room.", 403);
  }

  const storedHash = loaded.privateData.player_tokens[player.id];
  if (!storedHash || !tokenMatchesHash(player.token, storedHash)) {
    throw new RoomError("Player verification failed.", 403);
  }

  return seatIndex as Seat;
}

// ---------------------------------------------------------------------------
// Database helpers
// ---------------------------------------------------------------------------

async function loadRoom(rawCode: string): Promise<LoadedRoom> {
  const code = normalizeRoomCode(rawCode);
  const supabase = getSupabaseAdmin();

  // One query so public and private data come from the same snapshot.
  const { data, error } = await supabase
    .from("rooms")
    .select(`${ROOM_COLUMNS}, room_private(player_tokens, player_users, secret)`)
    .eq("code", code)
    .maybeSingle();

  if (error) {
    throw new RoomError("Could not load the room.", 500, error.message);
  }
  if (!data) {
    throw new RoomError("Room not found. Check the code and try again.", 404);
  }

  const { room_private: privateData, ...room } = data as unknown as Room<BaseGameState> & {
    room_private: RoomPrivateData | null;
  };
  if (!privateData) {
    throw new RoomError("Room data is incomplete.", 500);
  }

  return { room, privateData };
}

/** Returns the saved room, or null if someone else saved first (version changed). */
async function trySaveRoom(room: Room<BaseGameState>, update: RoomUpdate): Promise<Room<BaseGameState> | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.rpc("save_room_update", {
    p_room_id: room.id,
    p_expected_version: room.version,
    p_status: update.status,
    p_players: update.players,
    p_state: update.state,
    p_player_tokens: update.playerTokens,
    p_player_users: update.playerUsers,
    p_secret: update.secret,
    p_awards: update.awards ?? [],
  });

  if (error) {
    throw new RoomError("Could not save the room.", 500, error.message);
  }

  const savedRows = data as Room<BaseGameState>[] | null;
  if (!savedRows || savedRows.length === 0) {
    return null;
  }
  return savedRows[0];
}

/**
 * Load -> build update -> save, retrying when another request saved in between.
 * `buildUpdate` may return null to mean "nothing to change".
 */
async function updateRoomWithRetry(
  code: string,
  buildUpdate: (loaded: LoadedRoom) => RoomUpdate | null,
): Promise<Room<BaseGameState>> {
  for (let attempt = 1; attempt <= MAX_SAVE_ATTEMPTS; attempt++) {
    const loaded = await loadRoom(code);
    const update = buildUpdate(loaded);
    if (!update) {
      return loaded.room;
    }

    const savedRoom = await trySaveRoom(loaded.room, update);
    if (savedRoom) {
      return savedRoom;
    }
  }

  throw new RoomError("The room is busy. Please try again.", 409);
}

async function deleteStaleRooms(): Promise<void> {
  const cutoff = new Date(Date.now() - STALE_ROOM_AGE_MS).toISOString();
  const { error } = await getSupabaseAdmin().from("rooms").delete().lt("updated_at", cutoff);
  if (error) {
    // Cleanup is best-effort; never block room creation because of it.
    console.warn("Stale room cleanup failed:", error.message);
  }
}

function statusFromState(state: BaseGameState): RoomStatus {
  return state.result.status === "ongoing" ? "playing" : "finished";
}

function playerUsersOf(privateData: RoomPrivateData): Record<string, string> {
  return privateData.player_users ?? {};
}

/**
 * Coins for the move that just ended a game: a win pays the winner, a draw pays both.
 * Only signed-in players earn, and never when both seats are the same account.
 */
function coinAwardsFor(loaded: LoadedRoom, nextState: BaseGameState): CoinAward[] {
  const { room } = loaded;
  if (room.state.result.status !== "ongoing" || nextState.result.status === "ongoing") {
    return [];
  }

  const playerUsers = playerUsersOf(loaded.privateData);
  const seatUsers = room.players.map((roomPlayer) => playerUsers[roomPlayer.id] ?? null);
  if (seatUsers.length < PLAYER_COUNT || (seatUsers[0] !== null && seatUsers[0] === seatUsers[1])) {
    return [];
  }

  if (nextState.result.status === "win" && nextState.result.winnerSeat !== null) {
    const winnerUser = seatUsers[nextState.result.winnerSeat];
    return winnerUser ? [{ user_id: winnerUser, amount: COINS_FOR_WIN, reason: "win" }] : [];
  }

  return seatUsers
    .filter((userId): userId is string => userId !== null)
    .map((userId) => ({ user_id: userId, amount: COINS_FOR_DRAW, reason: "draw" as const }));
}

function withAvatar(player: PlayerCredentials, avatar: string | undefined): RoomPlayer {
  return avatar ? { id: player.id, name: player.name, avatar } : { id: player.id, name: player.name };
}

// ---------------------------------------------------------------------------
// Public service API (used by the route handlers)
// ---------------------------------------------------------------------------

export async function createRoom(
  gameType: GameType,
  player: PlayerCredentials,
  userId: string | null,
): Promise<Room<BaseGameState>> {
  // Cleanup is best-effort, so run it after the response instead of making the player wait for it.
  after(deleteStaleRooms);

  const supabase = getSupabaseAdmin();
  const hostSeat: Seat = 0;
  const { state, secret } = getGameEngine(gameType).createInitialState(hostSeat);
  const avatar = await getAvatarForUser(userId);

  for (let attempt = 1; attempt <= MAX_CODE_ATTEMPTS; attempt++) {
    const { data: room, error } = await supabase
      .from("rooms")
      .insert({
        code: generateRoomCode(),
        game_type: gameType,
        status: "waiting",
        players: [withAvatar(player, avatar)],
        state,
      })
      .select(ROOM_COLUMNS)
      .single();

    if (error?.code === UNIQUE_VIOLATION_CODE) {
      continue; // Room code already used, try another one.
    }
    if (error || !room) {
      throw new RoomError("Could not create the room.", 500, error?.message);
    }

    const createdRoom = room as unknown as Room<BaseGameState>;
    const { error: privateError } = await supabase.from("room_private").insert({
      room_id: createdRoom.id,
      player_tokens: { [player.id]: hashToken(player.token) },
      player_users: userId ? { [player.id]: userId } : {},
      secret,
    });

    if (privateError) {
      await supabase.from("rooms").delete().eq("id", createdRoom.id);
      throw new RoomError("Could not create the room.", 500, privateError.message);
    }

    return createdRoom;
  }

  throw new RoomError("Could not find a free room code. Please try again.", 503);
}

export async function joinRoom(
  code: string,
  player: PlayerCredentials,
  userId: string | null,
): Promise<Room<BaseGameState>> {
  const avatar = await getAvatarForUser(userId);
  return updateRoomWithRetry(code, (loaded) => {
    const { room, privateData } = loaded;
    const alreadyInRoom = room.players.some((roomPlayer) => roomPlayer.id === player.id);

    if (alreadyInRoom) {
      requireSeat(loaded, player); // Re-joining (e.g. page refresh): just verify identity.
      return null;
    }
    if (room.players.length >= PLAYER_COUNT) {
      throw new RoomError("This room is full.", 409);
    }

    const players = [...room.players, withAvatar(player, avatar)];
    const playerUsers = playerUsersOf(privateData);
    const roomIsFull = players.length === PLAYER_COUNT;

    return {
      status: roomIsFull ? "playing" : "waiting",
      players,
      state: room.state,
      playerTokens: { ...privateData.player_tokens, [player.id]: hashToken(player.token) },
      playerUsers: userId ? { ...playerUsers, [player.id]: userId } : playerUsers,
      secret: privateData.secret,
    };
  });
}

export async function makeMove(code: string, player: PlayerCredentials, move: unknown): Promise<Room<BaseGameState>> {
  return updateRoomWithRetry(code, (loaded) => {
    const { room, privateData } = loaded;
    const seat = requireSeat(loaded, player);

    if (room.status === "waiting") {
      throw new RoomError("Waiting for another player to join.", 409);
    }
    if (room.status === "finished") {
      throw new RoomError("The game is over. Start a rematch to play again.", 409);
    }

    const outcome = getGameEngine(room.game_type).applyMove(room.state, privateData.secret, seat, move);
    if (!outcome.ok) {
      throw new RoomError(outcome.error, 400);
    }

    return {
      status: statusFromState(outcome.state),
      players: room.players,
      state: outcome.state,
      playerTokens: privateData.player_tokens,
      playerUsers: playerUsersOf(privateData),
      secret: outcome.secret,
      awards: coinAwardsFor(loaded, outcome.state),
    };
  });
}

export async function startRematch(code: string, player: PlayerCredentials): Promise<Room<BaseGameState>> {
  return updateRoomWithRetry(code, (loaded) => {
    const { room, privateData } = loaded;
    requireSeat(loaded, player);

    if (room.status !== "finished") {
      // The other player already started the rematch - nothing to do.
      return null;
    }

    // Swap who goes first so both players get a fair share of openings.
    const nextStartingSeat = otherSeat(room.state.startingSeat);
    const { state, secret } = getGameEngine(room.game_type).createInitialState(nextStartingSeat);

    return {
      status: "playing",
      players: room.players,
      state,
      playerTokens: privateData.player_tokens,
      playerUsers: playerUsersOf(privateData),
      secret,
    };
  });
}

/** The caller's own secret view of the game (e.g. their hidden ships). null for games without one. */
export async function getPrivateView(code: string, player: PlayerCredentials): Promise<unknown> {
  const loaded = await loadRoom(code);
  const seat = requireSeat(loaded, player);
  const engine = getGameEngine(loaded.room.game_type);
  return engine.getPrivateView ? engine.getPrivateView(loaded.privateData.secret, seat) : null;
}

/**
 * Sends an emote to the room. Only seated players may send, only emotes they own
 * (free ones for guests), and at most one every EMOTE_COOLDOWN_MS.
 */
export async function sendEmote(code: string, player: PlayerCredentials, emoteId: unknown): Promise<void> {
  const emote = getStoreItem(emoteId);
  if (!emote || emote.kind !== "emote") {
    throw new RoomError("Unknown emote.", 400);
  }

  const loaded = await loadRoom(code);
  const seat = requireSeat(loaded, player);
  const userId = playerUsersOf(loaded.privateData)[player.id] ?? null;
  if (!(await userOwnsItem(userId, emote.id))) {
    throw new RoomError("Unlock this emote in the store first.", 403);
  }

  const supabase = getSupabaseAdmin();
  const { data: lastEmote, error: lastError } = await supabase
    .from("room_emotes")
    .select("created_at")
    .eq("room_id", loaded.room.id)
    .eq("seat", seat)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (lastError) {
    throw new RoomError("Could not send the emote.", 500, lastError.message);
  }
  if (lastEmote && Date.now() - new Date(lastEmote.created_at as string).getTime() < EMOTE_COOLDOWN_MS) {
    throw new RoomError("Easy there! Wait a moment between emotes.", 429);
  }

  const { error } = await supabase.from("room_emotes").insert({ room_id: loaded.room.id, seat, emote_id: emote.id });
  if (error) {
    throw new RoomError("Could not send the emote.", 500, error.message);
  }
}
