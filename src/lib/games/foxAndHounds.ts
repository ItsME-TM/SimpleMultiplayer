import { DIAGONAL_DIRECTIONS, isInsideGrid } from "./grid";
import { moveFailed, ongoingResult, otherSeat, readIntegerField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

export const FOX_BOARD_SIZE = 8;
const HOUND_COUNT = 4;

/**
 * The starting seat plays the fox (who moves first); roles swap on rematch.
 * Hounds start on the bottom row and may only move diagonally up.
 * The fox wins by reaching the bottom row; the hounds win by trapping the fox.
 */
export interface FoxAndHoundsState extends BaseGameState {
  foxSeat: Seat;
  fox: number;
  hounds: number[];
  turnSeat: Seat;
  lastMove: { from: number; to: number } | null;
}

export interface FoxAndHoundsMove {
  from: number;
  to: number;
}

type EmptySecret = Record<string, never>;

function toRowColumn(cell: number): [number, number] {
  return [Math.floor(cell / FOX_BOARD_SIZE), cell % FOX_BOARD_SIZE];
}

function isOccupied(state: Pick<FoxAndHoundsState, "fox" | "hounds">, cell: number): boolean {
  return state.fox === cell || state.hounds.includes(cell);
}

/** Legal destinations for the piece on `from` (fox or hound). */
export function pieceDestinations(state: Pick<FoxAndHoundsState, "fox" | "hounds">, from: number): number[] {
  const isFox = state.fox === from;
  if (!isFox && !state.hounds.includes(from)) {
    return [];
  }
  const [row, column] = toRowColumn(from);
  return DIAGONAL_DIRECTIONS.filter(([rowStep]) => isFox || rowStep === -1)
    .map(([rowStep, columnStep]) => [row + rowStep, column + columnStep])
    .filter(([r, c]) => isInsideGrid(r, c, FOX_BOARD_SIZE, FOX_BOARD_SIZE))
    .map(([r, c]) => r * FOX_BOARD_SIZE + c)
    .filter((cell) => !isOccupied(state, cell));
}

function houndsCanMove(state: Pick<FoxAndHoundsState, "fox" | "hounds">): boolean {
  return state.hounds.some((hound) => pieceDestinations(state, hound).length > 0);
}

export const foxAndHoundsEngine: GameEngine<FoxAndHoundsState, EmptySecret> = {
  createInitialState(startingSeat) {
    const bottomRow = FOX_BOARD_SIZE - 1;
    const hounds = Array.from({ length: HOUND_COUNT }, (_, index) => bottomRow * FOX_BOARD_SIZE + index * 2);
    return {
      state: {
        foxSeat: startingSeat,
        fox: 3,
        hounds,
        turnSeat: startingSeat,
        startingSeat,
        lastMove: null,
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
    const lastCell = FOX_BOARD_SIZE * FOX_BOARD_SIZE - 1;
    const from = readIntegerField(move, "from", 0, lastCell);
    const to = readIntegerField(move, "to", 0, lastCell);
    if (from === null || to === null) {
      return moveFailed("Invalid move.");
    }
    const isFoxPlayer = seat === state.foxSeat;
    const ownsPiece = isFoxPlayer ? state.fox === from : state.hounds.includes(from);
    if (!ownsPiece) {
      return moveFailed(isFoxPlayer ? "Move the fox." : "Move one of your hounds.");
    }
    if (!pieceDestinations(state, from).includes(to)) {
      return moveFailed("That piece can't move there.");
    }

    const fox = isFoxPlayer ? to : state.fox;
    const hounds = isFoxPlayer ? state.hounds : state.hounds.map((hound) => (hound === from ? to : hound));
    const houndSeat = otherSeat(state.foxSeat);
    const next = { ...state, fox, hounds, lastMove: { from, to }, turnSeat: otherSeat(seat) };

    if (isFoxPlayer) {
      const foxReachedBottom = Math.floor(fox / FOX_BOARD_SIZE) === FOX_BOARD_SIZE - 1;
      // If the hounds are stuck they cannot stop the fox, so the fox wins.
      if (foxReachedBottom || !houndsCanMove(next)) {
        return { ok: true, secret, state: { ...next, result: winResult(state.foxSeat) } };
      }
      return { ok: true, secret, state: next };
    }

    if (pieceDestinations(next, fox).length === 0) {
      return { ok: true, secret, state: { ...next, result: winResult(houndSeat) } };
    }
    return { ok: true, secret, state: next };
  },
};
