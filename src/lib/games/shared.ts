import type { GameResult, Seat } from "./types";

/** Seats in a two-player game. Party games read their own count from the room. */
export const PLAYER_COUNT = 2;

export function otherSeat(seat: Seat): Seat {
  return seat === 0 ? 1 : 0;
}

/** The seat after `seat`, wrapping round the table. */
export function nextSeat(seat: Seat, playerCount: number): Seat {
  return (seat + 1) % playerCount;
}

/** [0, 1, ..., count - 1] */
export function seatList(count: number): Seat[] {
  return Array.from({ length: count }, (_, seat) => seat);
}

export function ongoingResult(): GameResult {
  return { status: "ongoing", winnerSeat: null };
}

export function winResult(winnerSeat: Seat): GameResult {
  return { status: "win", winnerSeat };
}

export function drawResult(): GameResult {
  return { status: "draw", winnerSeat: null };
}

export function moveFailed(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

/**
 * Reads a whole-number field from an untrusted move object.
 * Returns null when the field is missing or outside [min, max].
 */
export function readIntegerField(move: unknown, fieldName: string, min: number, max: number): number | null {
  if (typeof move !== "object" || move === null) {
    return null;
  }

  const value = (move as Record<string, unknown>)[fieldName];
  if (typeof value !== "number" || !Number.isInteger(value)) {
    return null;
  }

  if (value < min || value > max) {
    return null;
  }

  return value;
}

export function readStringField(move: unknown, fieldName: string): string | null {
  if (typeof move !== "object" || move === null) {
    return null;
  }

  const value = (move as Record<string, unknown>)[fieldName];
  return typeof value === "string" ? value : null;
}


/** Winner by score (highest wins), or a draw when several players share the top score. */
export function resultFromScores(scores: readonly number[]): GameResult {
  const best = Math.max(...scores);
  const leaders = scores.flatMap((score, seat) => (score === best ? [seat] : []));
  return leaders.length === 1 ? winResult(leaders[0]) : drawResult();
}
