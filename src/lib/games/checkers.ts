import { DIAGONAL_DIRECTIONS, isInsideGrid } from "./grid";
import { drawResult, moveFailed, ongoingResult, otherSeat, readIntegerField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

export const CHECKERS_SIZE = 8;
const STARTING_ROWS = 3;
/** Moves in a row without a capture before the game is a draw. */
const QUIET_MOVE_LIMIT = 80;

export interface CheckersPiece {
  seat: Seat;
  king: boolean;
}

export type CheckersCell = CheckersPiece | null;

/** Seat 0 starts at the bottom (high rows) and moves up; seat 1 starts at the top and moves down. */
export interface CheckersState extends BaseGameState {
  board: CheckersCell[];
  turnSeat: Seat;
  /** During a multi-jump the same piece must keep jumping. */
  jumpingFrom: number | null;
  lastMove: { from: number; to: number } | null;
  quietMoves: number;
}

export interface CheckersMove {
  from: number;
  to: number;
}

export interface CheckersStep {
  from: number;
  to: number;
  captured: number | null;
}

type EmptySecret = Record<string, never>;

function indexOf(row: number, column: number): number {
  return row * CHECKERS_SIZE + column;
}

export function isDarkSquare(cell: number): boolean {
  const row = Math.floor(cell / CHECKERS_SIZE);
  const column = cell % CHECKERS_SIZE;
  return (row + column) % 2 === 1;
}

function forwardRowStep(seat: Seat): number {
  return seat === 0 ? -1 : 1;
}

function stepsForPiece(board: CheckersCell[], from: number): { moves: CheckersStep[]; jumps: CheckersStep[] } {
  const piece = board[from];
  const moves: CheckersStep[] = [];
  const jumps: CheckersStep[] = [];
  if (!piece) {
    return { moves, jumps };
  }
  const row = Math.floor(from / CHECKERS_SIZE);
  const column = from % CHECKERS_SIZE;

  for (const [rowStep, columnStep] of DIAGONAL_DIRECTIONS) {
    if (!piece.king && rowStep !== forwardRowStep(piece.seat)) {
      continue;
    }
    const nextRow = row + rowStep;
    const nextColumn = column + columnStep;
    if (!isInsideGrid(nextRow, nextColumn, CHECKERS_SIZE, CHECKERS_SIZE)) {
      continue;
    }
    const nextCell = board[indexOf(nextRow, nextColumn)];
    if (nextCell === null) {
      moves.push({ from, to: indexOf(nextRow, nextColumn), captured: null });
      continue;
    }
    if (nextCell.seat === piece.seat) {
      continue;
    }
    const landRow = nextRow + rowStep;
    const landColumn = nextColumn + columnStep;
    if (isInsideGrid(landRow, landColumn, CHECKERS_SIZE, CHECKERS_SIZE) && board[indexOf(landRow, landColumn)] === null) {
      jumps.push({ from, to: indexOf(landRow, landColumn), captured: indexOf(nextRow, nextColumn) });
    }
  }
  return { moves, jumps };
}

/** Every legal step for the player to move. Captures are mandatory. */
export function legalSteps(state: CheckersState, seat: Seat): CheckersStep[] {
  if (state.jumpingFrom !== null) {
    return stepsForPiece(state.board, state.jumpingFrom).jumps;
  }
  const moves: CheckersStep[] = [];
  const jumps: CheckersStep[] = [];
  state.board.forEach((cell, index) => {
    if (cell?.seat === seat) {
      const steps = stepsForPiece(state.board, index);
      moves.push(...steps.moves);
      jumps.push(...steps.jumps);
    }
  });
  return jumps.length > 0 ? jumps : moves;
}

export const checkersEngine: GameEngine<CheckersState, EmptySecret> = {
  createInitialState(startingSeat) {
    const board: CheckersCell[] = Array.from({ length: CHECKERS_SIZE * CHECKERS_SIZE }, (_, cell) => {
      if (!isDarkSquare(cell)) {
        return null;
      }
      const row = Math.floor(cell / CHECKERS_SIZE);
      if (row < STARTING_ROWS) {
        return { seat: 1, king: false };
      }
      if (row >= CHECKERS_SIZE - STARTING_ROWS) {
        return { seat: 0, king: false };
      }
      return null;
    });
    return {
      state: {
        board,
        turnSeat: startingSeat,
        startingSeat,
        jumpingFrom: null,
        lastMove: null,
        quietMoves: 0,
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
    const lastCell = CHECKERS_SIZE * CHECKERS_SIZE - 1;
    const from = readIntegerField(move, "from", 0, lastCell);
    const to = readIntegerField(move, "to", 0, lastCell);
    if (from === null || to === null) {
      return moveFailed("Invalid move.");
    }

    const steps = legalSteps(state, seat);
    const step = steps.find((candidate) => candidate.from === from && candidate.to === to);
    if (!step) {
      const mustJump = steps.some((candidate) => candidate.captured !== null);
      return moveFailed(mustJump ? "You must take a jump." : "That move isn't allowed.");
    }

    const board = [...state.board];
    const piece = board[from] as CheckersPiece;
    board[from] = null;
    if (step.captured !== null) {
      board[step.captured] = null;
    }
    const landingRow = Math.floor(to / CHECKERS_SIZE);
    const promotionRow = seat === 0 ? 0 : CHECKERS_SIZE - 1;
    const becomesKing = !piece.king && landingRow === promotionRow;
    board[to] = { seat, king: piece.king || becomesKing };

    const quietMoves = step.captured === null ? state.quietMoves + 1 : 0;
    const base: CheckersState = { ...state, board, lastMove: { from, to }, quietMoves, jumpingFrom: null };

    // Keep jumping with the same piece if possible (a fresh king's turn ends).
    if (step.captured !== null && !becomesKing) {
      const continuing = { ...base, jumpingFrom: to };
      if (legalSteps(continuing, seat).length > 0) {
        return { ok: true, secret, state: continuing };
      }
    }

    const opponent = otherSeat(seat);
    const next: CheckersState = { ...base, turnSeat: opponent };
    if (legalSteps(next, opponent).length === 0) {
      return { ok: true, secret, state: { ...next, result: winResult(seat) } };
    }
    if (quietMoves >= QUIET_MOVE_LIMIT) {
      return { ok: true, secret, state: { ...next, result: drawResult() } };
    }
    return { ok: true, secret, state: next };
  },
};
