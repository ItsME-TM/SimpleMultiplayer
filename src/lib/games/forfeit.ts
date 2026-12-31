/**
 * Giving up, leaving and claiming a win from a player who stopped moving.
 * Pure logic (no network, no database), shared by the server and the room screen.
 * Only type imports here, so the tests can load this file straight from Node.
 */
import type { BaseGameState, ForfeitKind, Seat } from "./types";

/** How long the other player may go without moving before the win can be claimed. */
export const TIMEOUT_MS = 3 * 60 * 1000;

/** After this long, the waiting player sees a note that the claim is coming. */
export const TIMEOUT_NOTICE_MS = 60 * 1000;

/** Fields games use while every player picks or gets ready at the same time. */
const SIMULTANEOUS_FLAGS = ["hasChosen", "hasPicked", "ready"] as const;

/**
 * The seats the game is waiting on right now. Turn-based games wait on `turnSeat`; games where
 * everyone picks at once wait on whoever hasn't picked. null when the game can't tell (then a
 * timeout can't be claimed and players end the game instead).
 */
export function seatsWaitedOn(state: BaseGameState, playerCount: number): Seat[] | null {
  if (state.result.status !== "ongoing") {
    return null;
  }
  const fields = state as BaseGameState & Record<string, unknown>;
  if (typeof fields.turnSeat === "number") {
    return [fields.turnSeat];
  }
  for (const key of SIMULTANEOUS_FLAGS) {
    const flags = fields[key];
    if (Array.isArray(flags) && flags.length === playerCount && flags.every((flag) => typeof flag === "boolean")) {
      const waiting = flags.flatMap((done, seat) => (done ? [] : [seat]));
      return waiting.length > 0 ? waiting : null;
    }
  }
  return null;
}

/** Giving up, timing out and leaving only hand over a win in two-player games. */
export function canForfeit(playerCount: number): boolean {
  return playerCount === 2;
}

/**
 * Whether a running game may be stopped without a result. A ranked two-player game may not, or a
 * player about to lose could end it and keep their rating. They give up instead, and a player whose
 * friend stopped moving claims the win. Games that can't tell who is holding them up can still be
 * ended, because there the win can't be claimed.
 */
export function canEndWithoutResult(state: BaseGameState, playerCount: number, isRanked: boolean): boolean {
  return !isRanked || !canForfeit(playerCount) || state.result.status !== "ongoing" || seatsWaitedOn(state, playerCount) === null;
}

/** The finished state of a two-player game that `loserSeat` lost by forfeit. */
export function forfeitedState<TState extends BaseGameState>(state: TState, loserSeat: Seat, kind: ForfeitKind): TState {
  const winnerSeat: Seat = loserSeat === 0 ? 1 : 0;
  return { ...state, result: { status: "win", winnerSeat, forfeit: { seat: loserSeat, kind } } };
}

/**
 * When the game last moved on, for the claim-the-win timer. Rooms saved before games carried
 * `movedAt` fall back to the room's last save.
 */
export function lastMoveAt(state: BaseGameState, roomUpdatedAt: string): number {
  return typeof state.movedAt === "number" ? state.movedAt : Date.parse(roomUpdatedAt);
}

export type TimeoutCheck =
  | { ok: true; loserSeat: Seat }
  | { ok: false; error: string; remainingMs?: number };

/**
 * Whether `claimerSeat` may claim the win because the other player stopped moving.
 * `lastActivityMs` is when the game last moved on (a move or the game starting): see lastMoveAt.
 */
export function checkTimeoutClaim(
  state: BaseGameState,
  claimerSeat: Seat,
  playerCount: number,
  lastActivityMs: number,
  nowMs: number,
): TimeoutCheck {
  if (!canForfeit(playerCount)) {
    return { ok: false, error: "Claiming a win only works in two-player games. End the game instead." };
  }
  if (state.result.status !== "ongoing") {
    return { ok: false, error: "The game is already over." };
  }
  const waiting = seatsWaitedOn(state, playerCount);
  if (waiting === null) {
    return { ok: false, error: "This game can't tell who is holding it up. End the game instead." };
  }
  if (waiting.includes(claimerSeat)) {
    return { ok: false, error: "It's your move." };
  }
  const remainingMs = TIMEOUT_MS - (nowMs - lastActivityMs);
  if (remainingMs > 0) {
    const seconds = Math.ceil(remainingMs / 1000);
    return { ok: false, error: `They still have ${seconds} ${seconds === 1 ? "second" : "seconds"} to move.`, remainingMs };
  }
  return { ok: true, loserSeat: waiting[0] };
}

/** One line for the game-over card, e.g. "Alex gave up." `name` is "You" for the viewer. */
export function describeForfeit(kind: ForfeitKind, name: string): string {
  switch (kind) {
    case "resigned":
      return `${name} gave up.`;
    case "timed-out":
      return `${name} stopped moving for ${TIMEOUT_MS / 60000} minutes, so the win was claimed.`;
    case "left":
      return `${name} left the room.`;
  }
}
