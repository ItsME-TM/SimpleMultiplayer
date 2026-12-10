import { drawResult, moveFailed, ongoingResult, otherSeat, readIntegerField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

export const CONNECT_FOUR_ROWS = 6;
export const CONNECT_FOUR_COLUMNS = 7;
const CONNECT_LENGTH = 4;

/** [rowStep, columnStep] pairs: horizontal, vertical, and both diagonals. */
const DIRECTIONS: [number, number][] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

export type ConnectFourCell = Seat | null;

/** The board is a flat array: index = row * COLUMNS + column, row 0 is the top. */
export interface ConnectFourState extends BaseGameState {
  board: ConnectFourCell[];
  turnSeat: Seat;
  winningCells: number[];
  lastMoveIndex: number | null;
}

export interface ConnectFourMove {
  column: number;
}

type EmptySecret = Record<string, never>;

export function toCellIndex(row: number, column: number): number {
  return row * CONNECT_FOUR_COLUMNS + column;
}

function isInsideBoard(row: number, column: number): boolean {
  return row >= 0 && row < CONNECT_FOUR_ROWS && column >= 0 && column < CONNECT_FOUR_COLUMNS;
}

function findLowestEmptyRow(board: ConnectFourCell[], column: number): number | null {
  for (let row = CONNECT_FOUR_ROWS - 1; row >= 0; row--) {
    if (board[toCellIndex(row, column)] === null) {
      return row;
    }
  }
  return null;
}

/** Walks from a cell in one direction and collects matching cells (excluding the start). */
function collectMatchingCells(
  board: ConnectFourCell[],
  seat: Seat,
  startRow: number,
  startColumn: number,
  rowStep: number,
  columnStep: number,
): number[] {
  const cells: number[] = [];
  let row = startRow + rowStep;
  let column = startColumn + columnStep;

  while (isInsideBoard(row, column) && board[toCellIndex(row, column)] === seat) {
    cells.push(toCellIndex(row, column));
    row += rowStep;
    column += columnStep;
  }
  return cells;
}

/** Only the newly placed disc can create a win, so we only check lines through it. */
function findWinningCells(board: ConnectFourCell[], seat: Seat, row: number, column: number): number[] | null {
  for (const [rowStep, columnStep] of DIRECTIONS) {
    const forward = collectMatchingCells(board, seat, row, column, rowStep, columnStep);
    const backward = collectMatchingCells(board, seat, row, column, -rowStep, -columnStep);
    const line = [...backward, toCellIndex(row, column), ...forward];

    if (line.length >= CONNECT_LENGTH) {
      return line;
    }
  }
  return null;
}

export const connectFourEngine: GameEngine<ConnectFourState, EmptySecret> = {
  createInitialState(startingSeat) {
    return {
      state: {
        board: Array<ConnectFourCell>(CONNECT_FOUR_ROWS * CONNECT_FOUR_COLUMNS).fill(null),
        turnSeat: startingSeat,
        startingSeat,
        winningCells: [],
        lastMoveIndex: null,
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

    const column = readIntegerField(move, "column", 0, CONNECT_FOUR_COLUMNS - 1);
    if (column === null) {
      return moveFailed("Invalid column.");
    }

    const row = findLowestEmptyRow(state.board, column);
    if (row === null) {
      return moveFailed("That column is full.");
    }

    const placedIndex = toCellIndex(row, column);
    const board = [...state.board];
    board[placedIndex] = seat;
    const placedState = { ...state, board, lastMoveIndex: placedIndex };

    const winningCells = findWinningCells(board, seat, row, column);
    if (winningCells) {
      return { ok: true, secret, state: { ...placedState, winningCells, result: winResult(seat) } };
    }

    const boardIsFull = board.every((cell) => cell !== null);
    if (boardIsFull) {
      return { ok: true, secret, state: { ...placedState, result: drawResult() } };
    }

    return { ok: true, secret, state: { ...placedState, turnSeat: otherSeat(seat) } };
  },
};
