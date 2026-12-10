import { moveFailed, ongoingResult, otherSeat, readIntegerField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

export const CHOMP_ROWS = 5;
export const CHOMP_COLUMNS = 7;
/** The poisoned square is the top-left corner. */
export const CHOMP_POISON = 0;

export interface ChompState extends BaseGameState {
  /** true = still part of the bar. index = row * COLUMNS + column. */
  remaining: boolean[];
  turnSeat: Seat;
  lastBite: number | null;
}

export interface ChompMove {
  cell: number;
}

type EmptySecret = Record<string, never>;

/** Biting a square eats it and every square below and to the right of it. */
export function biteCells(remaining: boolean[], cell: number): number[] {
  const row = Math.floor(cell / CHOMP_COLUMNS);
  const column = cell % CHOMP_COLUMNS;
  return remaining
    .map((isLeft, index) => ({ isLeft, index }))
    .filter(({ isLeft, index }) => isLeft && Math.floor(index / CHOMP_COLUMNS) >= row && index % CHOMP_COLUMNS >= column)
    .map(({ index }) => index);
}

export const chompEngine: GameEngine<ChompState, EmptySecret> = {
  createInitialState(startingSeat) {
    return {
      state: {
        remaining: Array<boolean>(CHOMP_ROWS * CHOMP_COLUMNS).fill(true),
        turnSeat: startingSeat,
        startingSeat,
        lastBite: null,
        result: ongoingResult(),
      },
      secret: {},
    };
  },

  applyMove(state, secret, seat, move) {
    if (state.result.status !== "ongoing") {
      return moveFailed("The game is already over.");
    }
    if (state.turnSeat !== seat) {
      return moveFailed("It's not your turn.");
    }
    const cell = readIntegerField(move, "cell", 0, CHOMP_ROWS * CHOMP_COLUMNS - 1);
    if (cell === null || !state.remaining[cell]) {
      return moveFailed("That piece is already eaten.");
    }
    const remaining = [...state.remaining];
    for (const eaten of biteCells(state.remaining, cell)) {
      remaining[eaten] = false;
    }
    const next = { ...state, remaining, lastBite: cell, turnSeat: otherSeat(seat) };
    if (cell === CHOMP_POISON) {
      return { ok: true, secret, state: { ...next, result: winResult(otherSeat(seat)) } };
    }
    return { ok: true, secret, state: next };
  },
};
