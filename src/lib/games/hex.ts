import { moveFailed, ongoingResult, otherSeat, readIntegerField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

export const HEX_SIZE = 9;

const NEIGHBOR_STEPS: [number, number][] = [
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
];

export type HexCell = Seat | null;

/** Seat 0 joins the top and bottom edges; seat 1 joins the left and right edges. */
export interface HexState extends BaseGameState {
  board: HexCell[];
  turnSeat: Seat;
  lastMoveIndex: number | null;
  winningPath: number[];
}

export interface HexMove {
  cell: number;
}

type EmptySecret = Record<string, never>;

function isStartEdge(seat: Seat, row: number, column: number): boolean {
  return seat === 0 ? row === 0 : column === 0;
}

function isEndEdge(seat: Seat, row: number, column: number): boolean {
  return seat === 0 ? row === HEX_SIZE - 1 : column === HEX_SIZE - 1;
}

/** Breadth-first search from the seat's start edge; returns the connecting path if one exists. */
function findConnection(board: HexCell[], seat: Seat): number[] | null {
  const previous = new Map<number, number | null>();
  const queue: number[] = [];
  board.forEach((cell, index) => {
    if (cell === seat && isStartEdge(seat, Math.floor(index / HEX_SIZE), index % HEX_SIZE)) {
      previous.set(index, null);
      queue.push(index);
    }
  });

  while (queue.length > 0) {
    const current = queue.shift() as number;
    const row = Math.floor(current / HEX_SIZE);
    const column = current % HEX_SIZE;
    if (isEndEdge(seat, row, column)) {
      const path: number[] = [];
      let step: number | null = current;
      while (step !== null) {
        path.push(step);
        step = previous.get(step) ?? null;
      }
      return path;
    }
    for (const [rowStep, columnStep] of NEIGHBOR_STEPS) {
      const r = row + rowStep;
      const c = column + columnStep;
      if (r < 0 || r >= HEX_SIZE || c < 0 || c >= HEX_SIZE) {
        continue;
      }
      const next = r * HEX_SIZE + c;
      if (board[next] === seat && !previous.has(next)) {
        previous.set(next, current);
        queue.push(next);
      }
    }
  }
  return null;
}

export const hexEngine: GameEngine<HexState, EmptySecret> = {
  createInitialState(startingSeat) {
    return {
      state: {
        board: Array<HexCell>(HEX_SIZE * HEX_SIZE).fill(null),
        turnSeat: startingSeat,
        startingSeat,
        lastMoveIndex: null,
        winningPath: [],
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
    const cell = readIntegerField(move, "cell", 0, HEX_SIZE * HEX_SIZE - 1);
    if (cell === null) {
      return moveFailed("Invalid cell.");
    }
    if (state.board[cell] !== null) {
      return moveFailed("That cell is taken.");
    }
    const board = [...state.board];
    board[cell] = seat;
    const base = { ...state, board, lastMoveIndex: cell };

    // Hex can never end in a draw: a full board always has exactly one connection.
    const path = findConnection(board, seat);
    if (path) {
      return { ok: true, secret, state: { ...base, winningPath: path, result: winResult(seat) } };
    }
    return { ok: true, secret, state: { ...base, turnSeat: otherSeat(seat) } };
  },
};
