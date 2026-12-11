import type { BaseGameState, GameResult, Seat, SeriesTally } from "./types";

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

/** A whole team wins together. */
export function teamWinResult(winnerSeats: Seat[], winnerLabel: string): GameResult {
  return { status: "win", winnerSeat: winnerSeats[0] ?? null, winnerSeats, winnerLabel };
}

/** Every winning seat of a finished game (none for a draw). */
export function winnersOf(result: GameResult): Seat[] {
  if (result.status !== "win" || result.winnerSeat === null) {
    return [];
  }
  return result.winnerSeats ?? [result.winnerSeat];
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

/** The series tally including a finished game's own result. */
export function seriesWithResult(series: SeriesTally | undefined, result: GameResult, playerCount: number): SeriesTally {
  const wins = Array.from({ length: playerCount }, (_, seat) => series?.wins[seat] ?? 0);
  if (result.status === "win" && result.winnerSeat !== null) {
    winnersOf(result).forEach((seat) => (wins[seat] += 1));
    return { wins, draws: series?.draws ?? 0 };
  }
  return { wins, draws: (series?.draws ?? 0) + (result.status === "draw" ? 1 : 0) };
}

/** Score of the match so far as shown to players: earlier games plus this one once it has ended. */
export function shownSeries(state: BaseGameState, playerCount: number): SeriesTally | null {
  const tally = state.result.status === "ongoing" ? state.series : seriesWithResult(state.series, state.result, playerCount);
  if (!tally) {
    return null;
  }
  const games = tally.wins.reduce((sum, wins) => sum + wins, 0) + tally.draws;
  return games > 0 ? tally : null;
}
