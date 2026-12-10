import { moveFailed, ongoingResult, otherSeat, readIntegerField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

/** Sticks in each row at the start. */
export const LAST_STICK_START_ROWS = [1, 3, 5, 7];

export interface LastStickState extends BaseGameState {
  /** Sticks left in each row. */
  rows: number[];
  turnSeat: Seat;
  lastTake: { seat: Seat; row: number; count: number } | null;
}

export interface LastStickMove {
  row: number;
  count: number;
}

type EmptySecret = Record<string, never>;

/** Take any number of sticks from ONE row. Whoever takes the very last stick loses. */
export const lastStickEngine: GameEngine<LastStickState, EmptySecret> = {
  createInitialState(startingSeat) {
    return {
      state: {
        rows: [...LAST_STICK_START_ROWS],
        turnSeat: startingSeat,
        lastTake: null,
        startingSeat,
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

    const row = readIntegerField(move, "row", 0, state.rows.length - 1);
    if (row === null) {
      return moveFailed("Invalid row.");
    }
    const count = readIntegerField(move, "count", 1, state.rows[row]);
    if (count === null) {
      return moveFailed("Take at least one stick from a row that has sticks.");
    }

    const rows = [...state.rows];
    rows[row] -= count;
    const sticksLeft = rows.reduce((total, sticks) => total + sticks, 0);
    const nextState: LastStickState = { ...state, rows, lastTake: { seat, row, count } };

    if (sticksLeft === 0) {
      // This player took the last stick, so the other player wins.
      return { ok: true, secret, state: { ...nextState, result: winResult(otherSeat(seat)) } };
    }
    return { ok: true, secret, state: { ...nextState, turnSeat: otherSeat(seat) } };
  },
};
