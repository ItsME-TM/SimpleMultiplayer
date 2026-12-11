import { isInsideGrid } from "./grid";
import { drawResult, moveFailed, nextSeat, ongoingResult, readIntegerField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

export const PARTY_LINE_SIZE = 9;
const CELL_COUNT = PARTY_LINE_SIZE * PARTY_LINE_SIZE;
export const PARTY_LINE_LENGTH = 4;

/** [rowStep, columnStep]: horizontal, vertical and both diagonals. */
const DIRECTIONS: [number, number][] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

export type PartyLineCell = Seat | null;

/** Three or four players take turns placing a piece anywhere. First to line up four wins. */
export interface PartyLineState extends BaseGameState {
  /** Flat board: index = row * PARTY_LINE_SIZE + column. */
  board: PartyLineCell[];
  turnSeat: Seat;
  playerCount: number;
  winningCells: number[];
  lastMoveIndex: number | null;
}

export interface PartyLineMove {
  cell: number;
}

type EmptySecret = Record<string, never>;

function lineThrough(board: PartyLineCell[], seat: Seat, cell: number): number[] | null {
  const row = Math.floor(cell / PARTY_LINE_SIZE);
  const column = cell % PARTY_LINE_SIZE;
  for (const [rowStep, columnStep] of DIRECTIONS) {
    const line = [cell];
    for (const direction of [1, -1]) {
      let currentRow = row + rowStep * direction;
      let currentColumn = column + columnStep * direction;
      while (
        isInsideGrid(currentRow, currentColumn, PARTY_LINE_SIZE, PARTY_LINE_SIZE) &&
        board[currentRow * PARTY_LINE_SIZE + currentColumn] === seat
      ) {
        line.push(currentRow * PARTY_LINE_SIZE + currentColumn);
        currentRow += rowStep * direction;
        currentColumn += columnStep * direction;
      }
    }
    if (line.length >= PARTY_LINE_LENGTH) {
      return line;
    }
  }
  return null;
}

export const partyLineEngine: GameEngine<PartyLineState, EmptySecret> = {
  createInitialState(startingSeat, playerCount = 3) {
    return {
      state: {
        board: Array<PartyLineCell>(CELL_COUNT).fill(null),
        turnSeat: startingSeat,
        playerCount,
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
    const cell = readIntegerField(move, "cell", 0, CELL_COUNT - 1);
    if (cell === null) {
      return moveFailed("Pick a square.");
    }
    if (state.board[cell] !== null) {
      return moveFailed("That square is taken.");
    }

    const board = [...state.board];
    board[cell] = seat;
    const line = lineThrough(board, seat, cell);
    if (line) {
      return { ok: true, secret, state: { ...state, board, lastMoveIndex: cell, winningCells: line, result: winResult(seat) } };
    }
    if (board.every((square) => square !== null)) {
      return { ok: true, secret, state: { ...state, board, lastMoveIndex: cell, result: drawResult() } };
    }
    return {
      ok: true,
      secret,
      state: { ...state, board, lastMoveIndex: cell, turnSeat: nextSeat(seat, state.playerCount) },
    };
  },
};
