import { seriesWithResult } from "@/lib/games/shared";
import type { BaseGameState, GameEngine, GameType, Seat, SeriesTally } from "@/lib/games/types";
import type { Room } from "@/lib/rooms/types";

/**
 * A game played offline on one phone. Everything lives in the browser: no room, no server,
 * no coins. The same engines as the online rooms decide every move.
 */
type AnyEngine = GameEngine<BaseGameState, unknown>;

/** How many earlier positions Undo can go back to. */
const UNDO_LIMIT = 50;

interface Snapshot {
  state: BaseGameState;
  secret: unknown;
}

export interface LocalMatch {
  gameType: GameType;
  names: string[];
  state: BaseGameState;
  secret: unknown;
  /** Earlier positions in this game, oldest first, for Undo. */
  history: Snapshot[];
  /** The seat who played the last move, so the page can say "pass the phone". null at the start. */
  lastMover: Seat | null;
  /** True when boards that can turn should face whoever's turn it is. */
  turnBoard: boolean;
  /** Bumped on every change. */
  version: number;
  /** 1 for the first game with these players, +1 for each Play again or Restart. */
  gameNumber: number;
}

export type LocalMoveOutcome = { ok: true; match: LocalMatch } | { ok: false; error: string };

export const OFFLINE_ROOM_ID = "offline";

export function startLocalMatch(
  engine: AnyEngine,
  gameType: GameType,
  names: string[],
  startingSeat: Seat = 0,
  series?: SeriesTally,
  turnBoard = false,
): LocalMatch {
  const { state, secret } = engine.createInitialState(startingSeat, names.length);
  return {
    gameType,
    names,
    state: series ? { ...state, series } : state,
    secret,
    history: [],
    lastMover: null,
    turnBoard,
    version: 1,
    gameNumber: 1,
  };
}

/** Whose turn it is, or null once the game is over. */
export function currentSeat(match: LocalMatch): Seat | null {
  if (match.state.result.status !== "ongoing") {
    return null;
  }
  const turnSeat = (match.state as BaseGameState & { turnSeat?: unknown }).turnSeat;
  return typeof turnSeat === "number" ? turnSeat : null;
}

export function isFinished(match: LocalMatch): boolean {
  return match.state.result.status !== "ongoing";
}

/** Tries per move to spot dice or shuffles: if replaying the same move ever gives a different result, luck was involved. */
const LUCK_CHECKS = 3;

function hasHiddenInfo(secret: unknown): boolean {
  return typeof secret === "object" && secret !== null && Object.keys(secret).length > 0;
}

/**
 * True when Undo must not go back past this move: it rolled dice (taking it back would let the
 * player roll again until they like the result) or the game hides things (a card face, a gem, the
 * word) that the move may have shown. Ordinary moves in open games stay undoable.
 */
function isFinalMove(engine: AnyEngine, match: LocalMatch, seat: Seat, move: unknown, played: BaseGameState): boolean {
  if (hasHiddenInfo(match.secret)) {
    return true;
  }
  const result = JSON.stringify(played);
  for (let check = 0; check < LUCK_CHECKS; check++) {
    const replay = engine.applyMove(match.state, match.secret, seat, move);
    if (!replay.ok || JSON.stringify(replay.state) !== result) {
      return true;
    }
  }
  return false;
}

/** Plays one move for the player whose turn it is. */
export function applyLocalMove(match: LocalMatch, engine: AnyEngine, move: unknown): LocalMoveOutcome {
  const seat = currentSeat(match);
  if (seat === null) {
    return { ok: false, error: "This game is over." };
  }
  const outcome = engine.applyMove(match.state, match.secret, seat, move);
  if (!outcome.ok) {
    return outcome;
  }
  const history = isFinalMove(engine, match, seat, move, outcome.state)
    ? []
    : [...match.history, { state: match.state, secret: match.secret }].slice(-UNDO_LIMIT);
  // Engines build a fresh state, so carry the match score over as the server does.
  const state = match.state.series ? { ...outcome.state, series: match.state.series } : outcome.state;
  return {
    ok: true,
    match: { ...match, state, secret: outcome.secret, history, lastMover: seat, version: match.version + 1 },
  };
}

export function canUndo(match: LocalMatch): boolean {
  return match.history.length > 0;
}

/** Takes back the last move (also after the game ended). */
export function undoLocalMove(match: LocalMatch): LocalMatch {
  const previous = match.history.at(-1);
  if (!previous) {
    return match;
  }
  const history = match.history.slice(0, -1);
  const before = history.at(-1);
  const lastMover = before ? currentSeatOf(before.state) : null;
  return { ...match, state: previous.state, secret: previous.secret, history, lastMover, version: match.version + 1 };
}

function currentSeatOf(state: BaseGameState): Seat | null {
  const turnSeat = (state as BaseGameState & { turnSeat?: unknown }).turnSeat;
  return typeof turnSeat === "number" ? turnSeat : null;
}

/** A new game of the same kind with the same players. The next player starts, and the match score carries on. */
export function rematchLocal(match: LocalMatch, engine: AnyEngine): LocalMatch {
  const playerCount = match.names.length;
  const series = isFinished(match) ? seriesWithResult(match.state.series, match.state.result, playerCount) : match.state.series;
  const startingSeat = (match.state.startingSeat + 1) % playerCount;
  const next = startLocalMatch(engine, match.gameType, match.names, startingSeat, series, match.turnBoard);
  return { ...next, version: match.version + 1, gameNumber: match.gameNumber + 1 };
}

/** The match dressed as a room, so the online game boards, status lines and result card can show it. */
export function localRoom(match: LocalMatch): Room<BaseGameState> {
  const players = match.names.map((name, seat) => ({ id: `offline-${seat}`, name }));
  const now = new Date(0).toISOString();
  return {
    id: OFFLINE_ROOM_ID,
    code: "OFFLINE",
    game_type: match.gameType,
    status: isFinished(match) ? "finished" : "playing",
    players,
    members: players,
    state: match.state,
    version: match.version,
    created_at: now,
    updated_at: now,
  };
}

const STORAGE_KEY = "simple-multiplayer:offline-match";

/** Reads a saved match, or null when there is none or it can't be read. */
export function parseSavedMatch(raw: string | null, isKnownGame: (type: string) => boolean): LocalMatch | null {
  if (!raw) {
    return null;
  }
  try {
    const value = JSON.parse(raw) as Partial<LocalMatch>;
    if (
      typeof value.gameType === "string" &&
      isKnownGame(value.gameType) &&
      Array.isArray(value.names) &&
      value.names.every((name) => typeof name === "string") &&
      value.state &&
      typeof value.state === "object" &&
      value.state.result &&
      Array.isArray(value.history) &&
      typeof value.version === "number"
    ) {
      return {
        gameType: value.gameType,
        names: value.names,
        state: value.state,
        secret: value.secret ?? {},
        history: value.history,
        lastMover: typeof value.lastMover === "number" ? value.lastMover : null,
        turnBoard: value.turnBoard === true,
        version: value.version,
        gameNumber: typeof value.gameNumber === "number" ? value.gameNumber : 1,
      };
    }
  } catch {
    // A damaged save is treated as no save.
  }
  return null;
}

export const LOCAL_MATCH_STORAGE_KEY = STORAGE_KEY;
