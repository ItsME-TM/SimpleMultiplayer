import { isInsideGrid, KING_DIRECTIONS } from "./grid";
import { moveFailed, ongoingResult, otherSeat, readIntegerField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

export const ISOLATION_SIZE = 7;

export interface IsolationState extends BaseGameState {
  /** Cells that have been burned and can never be used again. */
  burned: boolean[];
  positions: [number, number];
  turnSeat: Seat;
}

export interface IsolationMove {
  cell: number;
}

type EmptySecret = Record<string, never>;

/** Every cell the seat's piece can reach in a straight line (like a chess queen), stopping at any blocker. */
export function reachableCells(state: Pick<IsolationState, "burned" | "positions">, seat: Seat): number[] {
  const start = state.positions[seat];
  const blockedByPiece = state.positions[otherSeat(seat)];
  const row = Math.floor(start / ISOLATION_SIZE);
  const column = start % ISOLATION_SIZE;
  const cells: number[] = [];

  for (const [rowStep, columnStep] of KING_DIRECTIONS) {
    let r = row + rowStep;
    let c = column + columnStep;
    while (isInsideGrid(r, c, ISOLATION_SIZE, ISOLATION_SIZE)) {
      const cell = r * ISOLATION_SIZE + c;
      if (state.burned[cell] || cell === blockedByPiece) {
        break;
      }
      cells.push(cell);
      r += rowStep;
      c += columnStep;
    }
  }
  return cells;
}

export const isolationEngine: GameEngine<IsolationState, EmptySecret> = {
  createInitialState(startingSeat) {
    const lastCell = ISOLATION_SIZE * ISOLATION_SIZE - 1;
    return {
      state: {
        burned: Array<boolean>(ISOLATION_SIZE * ISOLATION_SIZE).fill(false),
        positions: [lastCell - Math.floor(ISOLATION_SIZE / 2), Math.floor(ISOLATION_SIZE / 2)],
        turnSeat: startingSeat,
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
    const cell = readIntegerField(move, "cell", 0, ISOLATION_SIZE * ISOLATION_SIZE - 1);
    if (cell === null || !reachableCells(state, seat).includes(cell)) {
      return moveFailed("Move in a straight line without crossing burned squares.");
    }

    const burned = [...state.burned];
    burned[state.positions[seat]] = true;
    const positions: [number, number] = [...state.positions];
    positions[seat] = cell;
    const opponent = otherSeat(seat);
    const next = { ...state, burned, positions, turnSeat: opponent };

    if (reachableCells(next, opponent).length === 0) {
      return { ok: true, secret, state: { ...next, result: winResult(seat) } };
    }
    return { ok: true, secret, state: next };
  },
};
