import { drawResult, moveFailed, ongoingResult, otherSeat, readIntegerField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

export const SUM_TARGET = 15;
export const SUM_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const SET_SIZE = 3;

export interface SumToFifteenState extends BaseGameState {
  /** owners[n - 1] is who claimed number n. */
  owners: (Seat | null)[];
  turnSeat: Seat;
  winningNumbers: number[];
}

export interface SumToFifteenMove {
  number: number;
}

type EmptySecret = Record<string, never>;

/** Finds three of the given numbers that add up to the target. */
function findWinningSet(numbers: number[]): number[] | null {
  for (let a = 0; a < numbers.length; a++) {
    for (let b = a + 1; b < numbers.length; b++) {
      for (let c = b + 1; c < numbers.length; c++) {
        if (numbers[a] + numbers[b] + numbers[c] === SUM_TARGET) {
          return [numbers[a], numbers[b], numbers[c]];
        }
      }
    }
  }
  return null;
}

export function numbersOf(owners: (Seat | null)[], seat: Seat): number[] {
  return SUM_NUMBERS.filter((number) => owners[number - 1] === seat);
}

export const sumToFifteenEngine: GameEngine<SumToFifteenState, EmptySecret> = {
  createInitialState(startingSeat) {
    return {
      state: {
        owners: Array<Seat | null>(SUM_NUMBERS.length).fill(null),
        turnSeat: startingSeat,
        startingSeat,
        winningNumbers: [],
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
    const number = readIntegerField(move, "number", 1, SUM_NUMBERS.length);
    if (number === null || state.owners[number - 1] !== null) {
      return moveFailed("Pick a number nobody has taken.");
    }
    const owners = [...state.owners];
    owners[number - 1] = seat;
    const next = { ...state, owners };

    const mine = numbersOf(owners, seat);
    const winningNumbers = mine.length >= SET_SIZE ? findWinningSet(mine) : null;
    if (winningNumbers) {
      return { ok: true, secret, state: { ...next, winningNumbers, result: winResult(seat) } };
    }
    if (owners.every((owner) => owner !== null)) {
      return { ok: true, secret, state: { ...next, result: drawResult() } };
    }
    return { ok: true, secret, state: { ...next, turnSeat: otherSeat(seat) } };
  },
};
