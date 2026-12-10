import type { GameResult, Seat } from "./types";

export const PLAYER_COUNT = 2;

export function otherSeat(seat: Seat): Seat {
  return seat === 0 ? 1 : 0;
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

/** Returns a shuffled copy (Fisher-Yates). Engines only run on the server, so Math.random is fine here. */
export function shuffled<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

/** Winner by score, or a draw when the scores are equal. */
export function resultFromScores(scores: [number, number]): GameResult {
  if (scores[0] === scores[1]) {
    return drawResult();
  }
  return winResult(scores[0] > scores[1] ? 0 : 1);
}
