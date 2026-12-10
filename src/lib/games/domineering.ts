import { moveFailed, ongoingResult, otherSeat, readIntegerField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

export const DOMINEERING_SIZE = 8;

export type DomineeringCell = Seat | null;

/** Seat 0 always places vertical dominoes, seat 1 horizontal ones. */
export interface DomineeringState extends BaseGameState {
  board: DomineeringCell[];
  turnSeat: Seat;
  lastPlaced: number[];
}

/** `cell` is the top cell (vertical) or left cell (horizontal) of the domino. */
export interface DomineeringMove {
  cell: number;
}

type EmptySecret = Record<string, never>;

/** The two cells a domino anchored at `cell` covers, or null if it would leave the board. */
export function dominoCells(seat: Seat, cell: number): [number, number] | null {
  const row = Math.floor(cell / DOMINEERING_SIZE);
  const column = cell % DOMINEERING_SIZE;
  if (seat === 0) {
    return row + 1 < DOMINEERING_SIZE ? [cell, cell + DOMINEERING_SIZE] : null;
  }
  return column + 1 < DOMINEERING_SIZE ? [cell, cell + 1] : null;
}

export function canPlace(board: DomineeringCell[], seat: Seat, cell: number): boolean {
  const cells = dominoCells(seat, cell);
  return cells !== null && board[cells[0]] === null && board[cells[1]] === null;
}

function hasAnyPlacement(board: DomineeringCell[], seat: Seat): boolean {
  return board.some((_, cell) => canPlace(board, seat, cell));
}

export const domineeringEngine: GameEngine<DomineeringState, EmptySecret> = {
  createInitialState(startingSeat) {
    return {
      state: {
        board: Array<DomineeringCell>(DOMINEERING_SIZE * DOMINEERING_SIZE).fill(null),
        turnSeat: startingSeat,
        startingSeat,
        lastPlaced: [],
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
    const cell = readIntegerField(move, "cell", 0, DOMINEERING_SIZE * DOMINEERING_SIZE - 1);
    if (cell === null || !canPlace(state.board, seat, cell)) {
      return moveFailed("Your domino doesn't fit there.");
    }
    const cells = dominoCells(seat, cell) as [number, number];
    const board = [...state.board];
    board[cells[0]] = seat;
    board[cells[1]] = seat;
    const opponent = otherSeat(seat);
    const next = { ...state, board, lastPlaced: cells, turnSeat: opponent };

    // Whoever cannot place a domino on their turn loses.
    if (!hasAnyPlacement(board, opponent)) {
      return { ok: true, secret, state: { ...next, result: winResult(seat) } };
    }
    return { ok: true, secret, state: next };
  },
};
