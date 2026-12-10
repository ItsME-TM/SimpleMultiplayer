import { drawResult, moveFailed, ongoingResult, otherSeat, readIntegerField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

export const FIVE_BOARD_SIZE = 15;
const LINE_LENGTH = 5;

/** [rowStep, columnStep] pairs: horizontal, vertical, and both diagonals. */
const DIRECTIONS: [number, number][] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

export type FiveCell = Seat | null;

/** Flat board: index = row * FIVE_BOARD_SIZE + column. */
export interface FiveInARowState extends BaseGameState {
  board: FiveCell[];
  turnSeat: Seat;
  winningCells: number[];
  lastMoveIndex: number | null;
}

export interface FiveInARowMove {
  cell: number;
}

type EmptySecret = Record<string, never>;

function isInsideBoard(row: number, column: number): boolean {
  return row >= 0 && row < FIVE_BOARD_SIZE && column >= 0 && column < FIVE_BOARD_SIZE;
}

function collectMatchingCells(board: FiveCell[], seat: Seat, row: number, column: number, rowStep: number, columnStep: number) {
  const cells: number[] = [];
  let currentRow = row + rowStep;
  let currentColumn = column + columnStep;
  while (isInsideBoard(currentRow, currentColumn) && board[currentRow * FIVE_BOARD_SIZE + currentColumn] === seat) {
    cells.push(currentRow * FIVE_BOARD_SIZE + currentColumn);
    currentRow += rowStep;
    currentColumn += columnStep;
  }
  return cells;
}

/** Only the new stone can make a line, so only lines through it are checked. */
function findWinningCells(board: FiveCell[], seat: Seat, cellIndex: number): number[] | null {
  const row = Math.floor(cellIndex / FIVE_BOARD_SIZE);
  const column = cellIndex % FIVE_BOARD_SIZE;
  for (const [rowStep, columnStep] of DIRECTIONS) {
    const forward = collectMatchingCells(board, seat, row, column, rowStep, columnStep);
    const backward = collectMatchingCells(board, seat, row, column, -rowStep, -columnStep);
    const line = [...backward, cellIndex, ...forward];
    if (line.length >= LINE_LENGTH) {
      return line;
    }
  }
  return null;
}

export const fiveInARowEngine: GameEngine<FiveInARowState, EmptySecret> = {
  createInitialState(startingSeat) {
    return {
      state: {
        board: Array<FiveCell>(FIVE_BOARD_SIZE * FIVE_BOARD_SIZE).fill(null),
        turnSeat: startingSeat,
        winningCells: [],
        lastMoveIndex: null,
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

    const cellIndex = readIntegerField(move, "cell", 0, FIVE_BOARD_SIZE * FIVE_BOARD_SIZE - 1);
    if (cellIndex === null) {
      return moveFailed("Invalid cell.");
    }
    if (state.board[cellIndex] !== null) {
      return moveFailed("That spot is already taken.");
    }

    const board = [...state.board];
    board[cellIndex] = seat;
    const placedState = { ...state, board, lastMoveIndex: cellIndex };

    const winningCells = findWinningCells(board, seat, cellIndex);
    if (winningCells) {
      return { ok: true, secret, state: { ...placedState, winningCells, result: winResult(seat) } };
    }
    if (board.every((cell) => cell !== null)) {
      return { ok: true, secret, state: { ...placedState, result: drawResult() } };
    }
    return { ok: true, secret, state: { ...placedState, turnSeat: otherSeat(seat) } };
  },
};
