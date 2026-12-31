import "server-only";
import { after } from "next/server";
import { createHash, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { getGameInfo, maxPlayersOf, minPlayersOf } from "@/lib/games/catalog";
import { getGameEngine } from "@/lib/games/engines";
import { canEndWithoutResult, canForfeit, checkTimeoutClaim, forfeitedState, lastMoveAt } from "@/lib/games/forfeit";
import { ongoingResult, seriesWithResult, winnersOf } from "@/lib/games/shared";
import type { BaseGameState, ForfeitKind, GameType, Seat } from "@/lib/games/types";
import {
  MAX_ROOM_MEMBERS,
  normalizeRoomCode,
  PLAYER_NAME_MAX_LENGTH,
  ROOM_CODE_LENGTH,
  ROOM_COLUMNS,
  type PlayerCredentials,
  type Room,
  type RoomPlayer,
  type RoomStatus,
  roomMembers,
} from "@/lib/rooms/types";
import type { PlayerLook } from "@/lib/store/account";
import { COINS_FOR_DRAW, COINS_FOR_WIN, getStoreItem } from "@/lib/store/catalog";
import { getLookForUser, rememberDisplayName, userOwnsItem } from "./accountService";
import { invitePayload } from "@/lib/push/shared";
import { areFriends } from "./friendsService";
import { queuePush } from "./pushService";
import { takeSlot } from "./rateLimit";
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
/** The same friend can be invited to the same room again after this long. */
const INVITE_COOLDOWN_MS = 30 * 1000;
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

/** A ranked game's finishing places, for apply_game_rating(). Place 1 = winner (a draw puts everyone first). */
interface RatingPlace {
  user_id: string;
  place: number;
}

interface LoadedRoom {
  room: Room<BaseGameState>;
  privateData: RoomPrivateData;
}

/** The full set of values a room update writes (public + private). */
interface RoomUpdate {
  status: RoomStatus;
  gameType: GameType | null;
  members: RoomPlayer[];
  players: RoomPlayer[];
  state: BaseGameState;
  playerTokens: Record<string, string>;
  playerUsers: Record<string, string>;
  secret: unknown;
  awards?: CoinAward[];
  ratingPlaces?: RatingPlace[] | null;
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

function verifyToken(loaded: LoadedRoom, player: PlayerCredentials): void {
  const storedHash = loaded.privateData.player_tokens[player.id];
  if (!storedHash || !tokenMatchesHash(player.token, storedHash)) {
    throw new RoomError("Player verification failed.", 403);
  }
}

/** Index of the player among the room's members, after checking their token. Throws if not in the room. */
function requireMember(loaded: LoadedRoom, player: PlayerCredentials): number {
  const memberIndex = roomMembers(loaded.room).findIndex((member) => member.id === player.id);
  if (memberIndex === -1) {
    throw new RoomError("You are not in this room.", 403);
  }
  verifyToken(loaded, player);
  return memberIndex;
}

/** The player's seat in the current game, or null when they are only watching. Checks their token. */
function seatOf(loaded: LoadedRoom, player: PlayerCredentials): Seat | null {
  requireMember(loaded, player);
  const seatIndex = loaded.room.players.findIndex((roomPlayer) => roomPlayer.id === player.id);
  return seatIndex === -1 ? null : seatIndex;
}

/** Finds the player's seat and checks their token. Throws if they are not playing this game. */
function requireSeat(loaded: LoadedRoom, player: PlayerCredentials): Seat {
  const seat = seatOf(loaded, player);
  if (seat === null) {
    throw new RoomError("You are watching this game, not playing in it.", 403);
  }
  return seat;
}

function requireGameType(room: Room): GameType {
  if (!room.game_type) {
    throw new RoomError("Pick a game first.", 409);
  }
  return room.game_type;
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

/**
 * The room as players see it (no tokens, no secrets). Browsers can't read the rooms table
 * themselves, so nobody can list every room and its code; they ask for one code at a time here.
 */
export async function getPublicRoom(rawCode: string): Promise<Room<BaseGameState>> {
  const code = normalizeRoomCode(rawCode);
  const { data, error } = await getSupabaseAdmin().from("rooms").select(ROOM_COLUMNS).eq("code", code).maybeSingle();
  if (error) {
    throw new RoomError("Could not load the room.", 500, error.message);
  }
  if (!data) {
    throw new RoomError("Room not found. It may have expired.", 404);
  }
  return data as unknown as Room<BaseGameState>;
}

/** Returns the saved room, or null if someone else saved first (version changed). */
async function trySaveRoom(room: Room<BaseGameState>, update: RoomUpdate): Promise<Room<BaseGameState> | null> {
  const supabase = getSupabaseAdmin();
  // Stamp the game with the time it last changed. The claim-the-win timer counts from this, not
  // from the room's updated_at, so someone joining to watch can't keep resetting it.
  const state = update.state === room.state ? update.state : { ...update.state, movedAt: Date.now() };
  const { data, error } = await supabase.rpc("save_room_state", {
    p_room_id: room.id,
    p_expected_version: room.version,
    p_status: update.status,
    p_game_type: update.gameType,
    p_members: update.members,
    p_players: update.players,
    p_state: state,
    p_player_tokens: update.playerTokens,
    p_player_users: update.playerUsers,
    p_secret: update.secret,
    p_awards: update.awards ?? [],
    p_rating_places: update.ratingPlaces ?? null,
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

/** Values that stay the same unless an update changes them. */
function unchanged(loaded: LoadedRoom): RoomUpdate {
  const { room, privateData } = loaded;
  return {
    status: room.status,
    gameType: room.game_type,
    members: roomMembers(room),
    players: room.players,
    state: room.state,
    playerTokens: privateData.player_tokens,
    playerUsers: playerUsersOf(privateData),
    secret: privateData.secret,
  };
}

/** State saved while a lobby has no game running. Never shown as a board. */
function lobbyState(): BaseGameState {
  return { result: ongoingResult(), startingSeat: 0 };
}

/**
 * Coins for the move that just ended a game: a win pays the winner, a draw pays every seat.
 * Only ranked games pay (every seat a different signed-in account), so nobody can farm coins by
 * losing on purpose to a guest window of their own.
 */
function coinAwardsFor(loaded: LoadedRoom, nextState: BaseGameState): CoinAward[] {
  const { room } = loaded;
  if (room.state.result.status !== "ongoing" || nextState.result.status === "ongoing") {
    return [];
  }
  if (!isRankedRoom(loaded)) {
    return [];
  }

  const playerUsers = playerUsersOf(loaded.privateData);
  const seatUsers = room.players.map((roomPlayer) => playerUsers[roomPlayer.id] ?? null);
  const signedInUsers = seatUsers.filter((userId): userId is string => userId !== null);
  if (seatUsers.length < 2 || new Set(signedInUsers).size !== signedInUsers.length) {
    return [];
  }

  if (nextState.result.status === "win" && nextState.result.winnerSeat !== null) {
    return winnersOf(nextState.result).flatMap((seat) => {
      const winnerUser = seatUsers[seat];
      return winnerUser ? [{ user_id: winnerUser, amount: COINS_FOR_WIN, reason: "win" as const }] : [];
    });
  }

  return signedInUsers.map((userId) => ({ user_id: userId, amount: COINS_FOR_DRAW, reason: "draw" as const }));
}

/** A game is ranked when every seat is a different signed-in account. */
function isRankedRoom(loaded: LoadedRoom): boolean {
  const playerUsers = playerUsersOf(loaded.privateData);
  const seatUsers = loaded.room.players.map((roomPlayer) => playerUsers[roomPlayer.id] ?? null);
  return seatUsers.length >= 2 && seatUsers.every((userId) => userId !== null) && new Set(seatUsers).size === seatUsers.length;
}

/**
 * Ranked places for the move that just ended a game, or null when the game is unranked.
 * A game is ranked only when every seat is a different signed-in account, so nobody can
 * farm rating against a guest window or against themselves.
 */
function ratingPlacesFor(loaded: LoadedRoom, nextState: BaseGameState): RatingPlace[] | null {
  const { room } = loaded;
  // Only the move that ends the game counts; the version check makes sure it saves once.
  if (room.state.result.status !== "ongoing" || nextState.result.status === "ongoing") {
    return null;
  }

  if (!isRankedRoom(loaded)) {
    return null;
  }

  const playerUsers = playerUsersOf(loaded.privateData);
  const winners = new Set(winnersOf(nextState.result));
  return room.players.map((roomPlayer, seat) => ({
    user_id: playerUsers[roomPlayer.id],
    place: winners.size === 0 || winners.has(seat) ? 1 : 2,
  }));
}

/**
 * Coins for a game won by forfeit. Only when every seat is a different signed-in account, so
 * nobody can earn coins by giving up from a guest window of their own.
 */
function forfeitAwardsFor(loaded: LoadedRoom, nextState: BaseGameState): CoinAward[] {
  return coinAwardsFor(loaded, nextState);
}

/** The update that ends a running two-player game with `loserSeat` losing by forfeit. */
function forfeitUpdate(loaded: LoadedRoom, loserSeat: Seat, kind: ForfeitKind): RoomUpdate {
  const state = forfeitedState(loaded.room.state, loserSeat, kind);
  return {
    ...unchanged(loaded),
    status: "finished",
    state,
    awards: forfeitAwardsFor(loaded, state),
    ratingPlaces: ratingPlacesFor(loaded, state),
  };
}

function withoutKey(record: Record<string, string>, key: string): Record<string, string> {
  return Object.fromEntries(Object.entries(record).filter(([entryKey]) => entryKey !== key));
}

/** A fresh game for these seats. */
function newGame(gameType: GameType, startingSeat: Seat, playerCount: number) {
  return getGameEngine(gameType).createInitialState(startingSeat, playerCount);
}

/** The player as others see them: name plus whatever avatar and cosmetics they wear. */
function withLook(player: PlayerCredentials, look: PlayerLook & { avatar?: string }): RoomPlayer {
  return { id: player.id, name: player.name, ...look };
}

function sameLook(a: RoomPlayer, b: RoomPlayer): boolean {
  return a.avatar === b.avatar && a.frame === b.frame && a.nameFx === b.nameFx && a.badge === b.badge;
}

// ---------------------------------------------------------------------------
// Public service API (used by the route handlers)
// ---------------------------------------------------------------------------

/**
 * Creates a room. With a game, the room waits for that game's seats to fill (the classic
 * "pick a game, send the link" flow). Without one, it opens as a lobby where friends gather
 * first and then pick any game together.
 */
export async function createRoom(
  gameType: GameType | null,
  player: PlayerCredentials,
  userId: string | null,
): Promise<Room<BaseGameState>> {
  // Cleanup is best-effort, so run it after the response instead of making the player wait for it.
  after(deleteStaleRooms);
  if (userId) {
    after(() => rememberDisplayName(userId, player.name));
  }

  const supabase = getSupabaseAdmin();
  const setup = gameType ? newGame(gameType, 0, minPlayersOf(getGameInfo(gameType))) : { state: lobbyState(), secret: {} };
  const host = withLook(player, await getLookForUser(userId));

  for (let attempt = 1; attempt <= MAX_CODE_ATTEMPTS; attempt++) {
    const { data: room, error } = await supabase
      .from("rooms")
      .insert({
        code: generateRoomCode(),
        game_type: gameType,
        status: gameType ? "waiting" : "lobby",
        members: [host],
        players: gameType ? [host] : [],
        state: setup.state,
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
      secret: setup.secret,
    });

    if (privateError) {
      await supabase.from("rooms").delete().eq("id", createdRoom.id);
      throw new RoomError("Could not create the room.", 500, privateError.message);
    }

    return createdRoom;
  }

  throw new RoomError("Could not find a free room code. Please try again.", 503);
}

/**
 * Joins the room. While a picked game is waiting for players, the newcomer also takes a seat,
 * and the game starts by itself once every seat is filled. Otherwise they join the room and
 * watch until the next game.
 */
export async function joinRoom(
  code: string,
  player: PlayerCredentials,
  userId: string | null,
): Promise<Room<BaseGameState>> {
  const look = await getLookForUser(userId);
  if (userId) {
    after(() => rememberDisplayName(userId, player.name));
  }
  return updateRoomWithRetry(code, (loaded) => {
    const { room, privateData } = loaded;
    const members = roomMembers(room);

    const existing = members.find((member) => member.id === player.id);
    if (existing) {
      requireMember(loaded, player); // Re-joining (e.g. page refresh): just verify identity.
      // Show anything they bought or put on since they joined. Guests keep what they had.
      const refreshed: RoomPlayer = { id: existing.id, name: existing.name, ...look };
      const linkedUser = playerUsersOf(privateData)[player.id];
      const isSeatedInRunningGame = room.status === "playing" && room.players.some((seated) => seated.id === player.id);
      // A guest who signed in since joining gets linked, so their next game earns coins. Not in
      // the middle of a game they're playing, or a guest seat could start earning halfway.
      const canLink = userId !== null && linkedUser === undefined && !isSeatedInRunningGame;
      if (!userId || (linkedUser !== userId && !canLink) || (linkedUser === userId && sameLook(existing, refreshed))) {
        return null;
      }
      const swap = (list: RoomPlayer[]) => list.map((member) => (member.id === player.id ? refreshed : member));
      const update = { ...unchanged(loaded), members: swap(members), players: swap(room.players) };
      return canLink ? { ...update, playerUsers: { ...playerUsersOf(privateData), [player.id]: userId } } : update;
    }
    if (members.length >= MAX_ROOM_MEMBERS) {
      throw new RoomError("This room is full.", 409);
    }

    const newcomer = withLook(player, look);
    const playerUsers = playerUsersOf(privateData);
    const update: RoomUpdate = {
      ...unchanged(loaded),
      members: [...members, newcomer],
      playerTokens: { ...privateData.player_tokens, [player.id]: hashToken(player.token) },
      playerUsers: userId ? { ...playerUsers, [player.id]: userId } : playerUsers,
    };

    const gameType = room.game_type;
    if (room.status !== "waiting" || !gameType) {
      return update;
    }

    const maxPlayers = maxPlayersOf(getGameInfo(gameType));
    if (room.players.length >= maxPlayers) {
      return update;
    }

    const players = [...room.players, newcomer];
    if (players.length < maxPlayers) {
      return { ...update, players };
    }

    // Every seat is taken: start the game.
    const { state, secret } = newGame(gameType, 0, players.length);
    return { ...update, players, status: "playing", state, secret };
  });
}

/**
 * Starts a game in the room. Any member may do this while no game is running (lobby, finished,
 * or a game still waiting for players). `rawPlayerIds` picks who plays, in seat order; when it
 * is missing, everyone already seated plays (for a waiting game) or every member does.
 */
export async function startGame(
  code: string,
  player: PlayerCredentials,
  gameType: GameType,
  rawPlayerIds: unknown,
): Promise<Room<BaseGameState>> {
  const info = getGameInfo(gameType);
  return updateRoomWithRetry(code, (loaded) => {
    const { room } = loaded;
    requireMember(loaded, player);

    if (room.status === "playing") {
      throw new RoomError("A game is still going. End it first.", 409);
    }

    const members = roomMembers(room);
    let players: RoomPlayer[];
    if (Array.isArray(rawPlayerIds)) {
      // Seats follow the order the caller picked (it matters in games like Fox & Hounds or Chess).
      const chosen = [...new Set(rawPlayerIds.filter((id): id is string => typeof id === "string"))];
      players = chosen.flatMap((id) => members.filter((member) => member.id === id));
      if (players.length !== rawPlayerIds.length) {
        throw new RoomError("Some of those players are not in the room.", 400);
      }
    } else if (room.status === "waiting" && room.game_type === gameType) {
      players = room.players;
    } else {
      players = members;
    }

    const min = minPlayersOf(info);
    const max = maxPlayersOf(info);
    if (players.length < min || players.length > max) {
      throw new RoomError(`${info.name} needs ${min === max ? min : `${min} to ${max}`} players.`, 400);
    }

    const { state, secret } = newGame(gameType, randomInt(players.length), players.length);
    return { ...unchanged(loaded), status: "playing", gameType, players, state, secret };
  });
}

/**
 * Ends the current game (or a finished one) and takes everyone back to the lobby to pick the next game.
 * A running ranked two-player game can't be ended this way: see canEndWithoutResult.
 */
export async function returnToLobby(code: string, player: PlayerCredentials): Promise<Room<BaseGameState>> {
  return updateRoomWithRetry(code, (loaded) => {
    const { room } = loaded;
    const seat = seatOf(loaded, player);

    if (room.status === "lobby") {
      return null;
    }
    if (room.status === "playing" && seat === null) {
      throw new RoomError("Only players in this game can end it.", 403);
    }
    if (room.status === "playing" && !canEndWithoutResult(room.state, room.players.length, isRankedRoom(loaded))) {
      throw new RoomError("This game counts for the leaderboard, so it needs a result. Give up instead, or claim the win if your friend stops moving.", 409);
    }

    return { ...unchanged(loaded), status: "lobby", players: [], state: lobbyState(), secret: {} };
  });
}

/**
 * Plays a move. Also returns the mover's own secret view after the move (e.g. their hand), so
 * card games can show it with the move instead of loading it in a second request.
 */
export async function makeMove(
  code: string,
  player: PlayerCredentials,
  move: unknown,
): Promise<{ room: Room<BaseGameState>; view: unknown }> {
  let moverView: unknown = null;
  const room = await updateRoomWithRetry(code, (loaded) => {
    const { room, privateData } = loaded;
    const seat = requireSeat(loaded, player);

    if (room.status === "lobby") {
      throw new RoomError("Pick a game first.", 409);
    }
    if (room.status === "waiting") {
      throw new RoomError("Waiting for more players to join.", 409);
    }
    if (room.status === "finished") {
      throw new RoomError("The game is over. Start a rematch to play again.", 409);
    }

    const outcome = getGameEngine(requireGameType(room)).applyMove(room.state, privateData.secret, seat, move);
    if (!outcome.ok) {
      throw new RoomError(outcome.error, 400);
    }

    // The match score lives beside the game, so engines never need to carry it.
    const state = room.state.series ? { ...outcome.state, series: room.state.series } : outcome.state;
    const engine = getGameEngine(requireGameType(room));
    moverView = engine.getPrivateView ? engine.getPrivateView(outcome.secret, seat) : null;
    return {
      ...unchanged(loaded),
      status: statusFromState(state),
      state,
      secret: outcome.secret,
      awards: coinAwardsFor(loaded, outcome.state),
      ratingPlaces: ratingPlacesFor(loaded, outcome.state),
    };
  });
  return { room, view: moverView };
}

export async function startRematch(code: string, player: PlayerCredentials): Promise<Room<BaseGameState>> {
  return updateRoomWithRetry(code, (loaded) => {
    const { room } = loaded;
    requireSeat(loaded, player);

    if (room.status !== "finished") {
      // Another player already started the rematch - nothing to do.
      return null;
    }
    const members = roomMembers(room);
    const gone = room.players.find((seated) => !members.some((member) => member.id === seated.id));
    if (gone) {
      throw new RoomError(`${gone.name} left the room. Pick another game instead.`, 409);
    }

    // Pass the first move round the table so everyone gets a fair share of openings.
    const playerCount = room.players.length;
    const nextStartingSeat = (room.state.startingSeat + 1) % playerCount;
    const { state, secret } = newGame(requireGameType(room), nextStartingSeat, playerCount);
    const series = seriesWithResult(room.state.series, room.state.result, playerCount);

    return { ...unchanged(loaded), status: "playing", state: { ...state, series }, secret };
  });
}

/** The caller's own secret view of the game (e.g. their hidden ships). null for games without one. */
export async function getPrivateView(code: string, player: PlayerCredentials): Promise<unknown> {
  const loaded = await loadRoom(code);
  const seat = seatOf(loaded, player);
  const { room } = loaded;
  if (seat === null || !room.game_type || room.status === "lobby") {
    return null;
  }
  const engine = getGameEngine(room.game_type);
  return engine.getPrivateView ? engine.getPrivateView(loaded.privateData.secret, seat) : null;
}

/**
 * Sends an emote to the room. Only room members may send (the row's `seat` is their place
 * among the members), only emotes they own
 * (free ones for guests), and at most one every EMOTE_COOLDOWN_MS.
 */
export async function sendEmote(code: string, player: PlayerCredentials, emoteId: unknown): Promise<void> {
  const emote = getStoreItem(emoteId);
  if (!emote || emote.kind !== "emote") {
    throw new RoomError("Unknown emote.", 400);
  }

  const loaded = await loadRoom(code);
  const seat = requireMember(loaded, player);
  const userId = playerUsersOf(loaded.privateData)[player.id] ?? null;
  if (!(await userOwnsItem(userId, emote.id))) {
    throw new RoomError("Unlock this emote in the store first.", 403);
  }

  // Also counted in memory per player, so a burst of requests sent at once can't all slip past
  // the check below before any of them is saved.
  if (!takeSlot(`emote:${loaded.room.id}:${player.id}`, 1, EMOTE_COOLDOWN_MS)) {
    throw new RoomError("Easy there! Wait a moment between emotes.", 429);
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

/**
 * The account behind another member of the room, so players can add each other as friends
 * after a game. The caller must be in the room. Never sent to the browser.
 */
export async function findMemberUser(code: string, player: PlayerCredentials, rawTargetId: unknown): Promise<string> {
  const loaded = await loadRoom(code);
  requireMember(loaded, player);

  const target = roomMembers(loaded.room).find((member) => member.id === rawTargetId);
  if (!target) {
    throw new RoomError("That player isn't in this room.", 404);
  }
  const userId = playerUsersOf(loaded.privateData)[target.id];
  if (!userId) {
    throw new RoomError(`${target.name} is playing as a guest. They need to sign in first.`, 409);
  }
  return userId;
}

/**
 * Invites a friend into the room. They get a live pop-up with a Join button.
 * The sender must be in the room and signed in, and the two must be friends.
 */
export async function inviteFriend(
  code: string,
  player: PlayerCredentials,
  userId: string,
  friendId: string,
): Promise<void> {
  const loaded = await loadRoom(code);
  requireMember(loaded, player);
  const { room } = loaded;
  const senderName = roomMembers(room).find((member) => member.id === player.id)?.name ?? player.name;

  if (roomMembers(room).length >= MAX_ROOM_MEMBERS) {
    throw new RoomError("This room is full.", 409);
  }
  if (!(await areFriends(userId, friendId))) {
    throw new RoomError("You can only invite friends.", 403);
  }

  const supabase = getSupabaseAdmin();
  const since = new Date(Date.now() - INVITE_COOLDOWN_MS).toISOString();
  const { data: recent, error: recentError } = await supabase
    .from("room_invites")
    .select("id")
    .eq("to_user", friendId)
    .eq("from_user", userId)
    .eq("room_code", room.code)
    .gt("created_at", since)
    .limit(1);
  if (recentError) {
    throw new RoomError("Could not send the invite.", 500, recentError.message);
  }
  if (recent && recent.length > 0) {
    throw new RoomError("Invite already sent. Give them a moment!", 429);
  }

  const gameType = room.status === "lobby" ? null : room.game_type;
  const { error } = await supabase.from("room_invites").insert({
    to_user: friendId,
    from_user: userId,
    // The name they joined the room with, not whatever this request says.
    from_name: senderName,
    room_code: room.code,
    game_type: gameType,
  });
  if (error) {
    throw new RoomError("Could not send the invite.", 500, error.message);
  }
  // The live pop-up only shows while they have the site open; this reaches their phone too.
  queuePush(friendId, "invites", () =>
    invitePayload(senderName, room.code, gameType ? getGameInfo(gameType).name : null),
  );
}

/**
 * Gives up the current game. In a two-player game the other player wins (and it counts for the
 * leaderboard like any win). Bigger games have no single winner to hand it to, so players end
 * those with "End game" instead.
 */
export async function resignGame(code: string, player: PlayerCredentials): Promise<Room<BaseGameState>> {
  return updateRoomWithRetry(code, (loaded) => {
    const { room } = loaded;
    const seat = requireSeat(loaded, player);
    if (room.status === "finished") {
      return null; // Already over (the other player may have just won).
    }
    if (room.status !== "playing") {
      throw new RoomError("No game is running.", 409);
    }
    if (!canForfeit(room.players.length)) {
      throw new RoomError("Giving up only works in two-player games. End the game instead.", 409);
    }
    return forfeitUpdate(loaded, seat, "resigned");
  });
}

/** Claims the win when the other player hasn't moved for a while (see TIMEOUT_MS). */
export async function claimTimeoutWin(code: string, player: PlayerCredentials): Promise<Room<BaseGameState>> {
  return updateRoomWithRetry(code, (loaded) => {
    const { room } = loaded;
    const seat = requireSeat(loaded, player);
    if (room.status !== "playing") {
      throw new RoomError("No game is running.", 409);
    }
    const check = checkTimeoutClaim(room.state, seat, room.players.length, lastMoveAt(room.state, room.updated_at), Date.now());
    if (!check.ok) {
      throw new RoomError(check.error, 409);
    }
    return forfeitUpdate(loaded, check.loserSeat, "timed-out");
  });
}

/**
 * Leaves the room for good. Leaving a running two-player game gives the other player the win;
 * leaving a bigger game ends it for everyone, the same as "End game". Whoever is next in the
 * room becomes its host.
 */
export async function leaveRoom(code: string, player: PlayerCredentials): Promise<Room<BaseGameState>> {
  return updateRoomWithRetry(code, (loaded) => {
    const { room, privateData } = loaded;
    requireMember(loaded, player);
    const seat = room.players.findIndex((seated) => seated.id === player.id);

    let update = unchanged(loaded);
    if (room.status === "playing" && seat !== -1) {
      update = canForfeit(room.players.length)
        ? forfeitUpdate(loaded, seat, "left")
        : { ...update, status: "lobby", players: [], state: lobbyState(), secret: {} };
    } else if (room.status === "waiting" && seat !== -1) {
      update = { ...update, players: room.players.filter((seated) => seated.id !== player.id) };
    }

    // Keep their name on the finished board, but under an id nobody can join with. Otherwise a
    // stranger could join with the old id (it's not secret) and play the rematch in their seat.
    if (seat !== -1 && update.status !== "lobby" && update.status !== "waiting") {
      update = {
        ...update,
        players: update.players.map((seated) => (seated.id === player.id ? { ...seated, id: `left-${randomUUID()}` } : seated)),
      };
    }

    const members = roomMembers(room).filter((member) => member.id !== player.id);
    update = {
      ...update,
      members,
      playerTokens: withoutKey(privateData.player_tokens, player.id),
      playerUsers: withoutKey(playerUsersOf(privateData), player.id),
    };

    if (members.length === 0) {
      // Nobody left: clear the seats too, so the empty room never shows old players as members.
      update = { ...update, status: "lobby", players: [], state: lobbyState(), secret: {} };
    }
    return update;
  });
}
