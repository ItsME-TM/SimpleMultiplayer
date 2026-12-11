import { isInsideGrid, ORTHOGONAL_DIRECTIONS } from "./grid";
import { moveFailed, ongoingResult, readIntegerField, resultFromScores } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

export const LAND_GRAB_SIZE = 8;
const CELL_COUNT = LAND_GRAB_SIZE * LAND_GRAB_SIZE;
const LAST = LAND_GRAB_SIZE - 1;

/** Home corner per seat: opposite corners first so two players start far apart. */
const HOME_CELLS = [0, LAST * LAND_GRAB_SIZE + LAST, LAST, LAST * LAND_GRAB_SIZE];

export type LandCell = Seat | null;

/**
 * Each player starts with one corner and, on their turn, claims one empty square next to
 * their land (up, down, left or right). A player with nowhere to grow is skipped.
 * When nobody can grow, the biggest land wins.
 */
export interface LandGrabState extends BaseGameState {
  /** Flat board: index = row * LAND_GRAB_SIZE + column. */
  board: LandCell[];
  turnSeat: Seat;
  /** Squares owned per seat. */
  scores: number[];
  lastMoveIndex: number | null;
}

export interface LandGrabMove {
  cell: number;
}

type EmptySecret = Record<string, never>;

function neighbours(cell: number): number[] {
  const row = Math.floor(cell / LAND_GRAB_SIZE);
  const column = cell % LAND_GRAB_SIZE;
  return ORTHOGONAL_DIRECTIONS.filter(([rowStep, columnStep]) =>
    isInsideGrid(row + rowStep, column + columnStep, LAND_GRAB_SIZE, LAND_GRAB_SIZE),
  ).map(([rowStep, columnStep]) => (row + rowStep) * LAND_GRAB_SIZE + column + columnStep);
}

/** Empty squares the seat may claim. Exported for the board's highlights. */
export function claimableCells(board: LandCell[], seat: Seat): number[] {
  return board.flatMap((cell, index) =>
    cell === null && neighbours(index).some((neighbour) => board[neighbour] === seat) ? [index] : [],
  );
}

export const landGrabEngine: GameEngine<LandGrabState, EmptySecret> = {
  createInitialState(startingSeat, playerCount = 2) {
    const board = Array<LandCell>(CELL_COUNT).fill(null);
    for (let seat = 0; seat < playerCount; seat++) {
      board[HOME_CELLS[seat]] = seat;
    }
    return {
      state: {
        board,
        turnSeat: startingSeat,
        scores: Array.from({ length: playerCount }, () => 1),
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
    if (!neighbours(cell).some((neighbour) => state.board[neighbour] === seat)) {
      return moveFailed("Claim a square next to your land.");
    }

    const board = [...state.board];
    board[cell] = seat;
    const scores = [...state.scores];
    scores[seat] += 1;

    // Next player round the table who still has room to grow.
    const playerCount = scores.length;
    for (let step = 1; step <= playerCount; step++) {
      const candidate = (seat + step) % playerCount;
      if (claimableCells(board, candidate).length > 0) {
        return { ok: true, secret, state: { ...state, board, scores, turnSeat: candidate, lastMoveIndex: cell } };
      }
    }

    return { ok: true, secret, state: { ...state, board, scores, lastMoveIndex: cell, result: resultFromScores(scores) } };
  },
};
