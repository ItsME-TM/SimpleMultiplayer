import { isInsideGrid, KING_DIRECTIONS } from "./grid";
import { drawResult, moveFailed, ongoingResult, otherSeat, readIntegerField, winResult } from "./shared";
import type { BaseGameState, GameEngine, GameResult, Seat } from "./types";

export const REVERSI_SIZE = 8;

export type ReversiCell = Seat | null;

export interface ReversiState extends BaseGameState {
  board: ReversiCell[];
  turnSeat: Seat;
  lastMoveIndex: number | null;
  /** Set when the previous player had no legal move and had to pass. */
  passedSeat: Seat | null;
}

export interface ReversiMove {
  cell: number;
}

type EmptySecret = Record<string, never>;

function indexOf(row: number, column: number): number {
  return row * REVERSI_SIZE + column;
}

/** Cells that would flip if `seat` played at `cell`. Empty means the move is illegal. */
export function findFlips(board: ReversiCell[], seat: Seat, cell: number): number[] {
  if (board[cell] !== null) {
    return [];
  }
  const row = Math.floor(cell / REVERSI_SIZE);
  const column = cell % REVERSI_SIZE;
  const flips: number[] = [];

  for (const [rowStep, columnStep] of KING_DIRECTIONS) {
    const line: number[] = [];
    let r = row + rowStep;
    let c = column + columnStep;
    while (isInsideGrid(r, c, REVERSI_SIZE, REVERSI_SIZE) && board[indexOf(r, c)] === otherSeat(seat)) {
      line.push(indexOf(r, c));
      r += rowStep;
      c += columnStep;
    }
    if (line.length > 0 && isInsideGrid(r, c, REVERSI_SIZE, REVERSI_SIZE) && board[indexOf(r, c)] === seat) {
      flips.push(...line);
    }
  }
  return flips;
}

export function hasAnyMove(board: ReversiCell[], seat: Seat): boolean {
  return board.some((_, cell) => findFlips(board, seat, cell).length > 0);
}

export function countDiscs(board: ReversiCell[]): [number, number] {
  return [board.filter((cell) => cell === 0).length, board.filter((cell) => cell === 1).length];
}

function finalResult(board: ReversiCell[]): GameResult {
  const [host, guest] = countDiscs(board);
  if (host === guest) {
    return drawResult();
  }
  return winResult(host > guest ? 0 : 1);
}

export const reversiEngine: GameEngine<ReversiState, EmptySecret> = {
  createInitialState(startingSeat) {
    const board = Array<ReversiCell>(REVERSI_SIZE * REVERSI_SIZE).fill(null);
    const middle = REVERSI_SIZE / 2;
    board[indexOf(middle - 1, middle - 1)] = otherSeat(startingSeat);
    board[indexOf(middle, middle)] = otherSeat(startingSeat);
    board[indexOf(middle - 1, middle)] = startingSeat;
    board[indexOf(middle, middle - 1)] = startingSeat;
    return {
      state: { board, turnSeat: startingSeat, startingSeat, lastMoveIndex: null, passedSeat: null, result: ongoingResult() },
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
    const cell = readIntegerField(move, "cell", 0, REVERSI_SIZE * REVERSI_SIZE - 1);
    if (cell === null) {
      return moveFailed("Invalid cell.");
    }
    const flips = findFlips(state.board, seat, cell);
    if (flips.length === 0) {
      return moveFailed("That move doesn't flip any discs.");
    }

    const board = [...state.board];
    board[cell] = seat;
    for (const flipped of flips) {
      board[flipped] = seat;
    }
    const base = { ...state, board, lastMoveIndex: cell, passedSeat: null };
    const opponent = otherSeat(seat);

    if (hasAnyMove(board, opponent)) {
      return { ok: true, secret, state: { ...base, turnSeat: opponent } };
    }
    if (hasAnyMove(board, seat)) {
      // Opponent must pass.
      return { ok: true, secret, state: { ...base, turnSeat: seat, passedSeat: opponent } };
    }
    return { ok: true, secret, state: { ...base, result: finalResult(board) } };
  },
};
