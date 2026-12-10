import { drawResult, moveFailed, ongoingResult, otherSeat, readIntegerField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

const BOARD_SIZE = 9;

const WINNING_LINES: number[][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export type TicTacToeCell = Seat | null;

export interface TicTacToeState extends BaseGameState {
  board: TicTacToeCell[];
  turnSeat: Seat;
  winningCells: number[];
}

export interface TicTacToeMove {
  cell: number;
}

type EmptySecret = Record<string, never>;

function findWinningLine(board: TicTacToeCell[], seat: Seat): number[] | null {
  for (const line of WINNING_LINES) {
    const ownsWholeLine = line.every((cellIndex) => board[cellIndex] === seat);
    if (ownsWholeLine) {
      return line;
    }
  }
  return null;
}

export const ticTacToeEngine: GameEngine<TicTacToeState, EmptySecret> = {
  createInitialState(startingSeat) {
    return {
      state: {
        board: Array<TicTacToeCell>(BOARD_SIZE).fill(null),
        turnSeat: startingSeat,
        startingSeat,
        winningCells: [],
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

    const cellIndex = readIntegerField(move, "cell", 0, BOARD_SIZE - 1);
    if (cellIndex === null) {
      return moveFailed("Invalid cell.");
    }
    if (state.board[cellIndex] !== null) {
      return moveFailed("That cell is already taken.");
    }

    const board = [...state.board];
    board[cellIndex] = seat;

    const winningLine = findWinningLine(board, seat);
    if (winningLine) {
      return { ok: true, secret, state: { ...state, board, winningCells: winningLine, result: winResult(seat) } };
    }

    const boardIsFull = board.every((cell) => cell !== null);
    if (boardIsFull) {
      return { ok: true, secret, state: { ...state, board, result: drawResult() } };
    }

    return { ok: true, secret, state: { ...state, board, turnSeat: otherSeat(seat) } };
  },
};
