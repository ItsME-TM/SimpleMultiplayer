import { drawResult, moveFailed, ongoingResult, otherSeat, readIntegerField, winResult } from "./shared";
import type { BaseGameState, GameEngine, GameResult, Seat } from "./types";

export const MANCALA_PITS_PER_SIDE = 6;
const SEEDS_PER_PIT = 4;
const TOTAL_SLOTS = (MANCALA_PITS_PER_SIDE + 1) * 2;

/**
 * Slots go counter-clockwise: 0-5 are seat 0's pits, 6 is seat 0's store,
 * 7-12 are seat 1's pits, 13 is seat 1's store.
 */
export interface MancalaState extends BaseGameState {
  slots: number[];
  turnSeat: Seat;
  lastSown: number[];
  /** True when the last move landed in the mover's store and they go again. */
  extraTurn: boolean;
  lastCapture: number | null;
}

export interface MancalaMove {
  pit: number;
}

type EmptySecret = Record<string, never>;

export function storeIndex(seat: Seat): number {
  return seat === 0 ? MANCALA_PITS_PER_SIDE : TOTAL_SLOTS - 1;
}

export function pitIndexes(seat: Seat): number[] {
  const first = seat === 0 ? 0 : MANCALA_PITS_PER_SIDE + 1;
  return Array.from({ length: MANCALA_PITS_PER_SIDE }, (_, offset) => first + offset);
}

function oppositePit(pit: number): number {
  return TOTAL_SLOTS - 2 - pit;
}

function sideIsEmpty(slots: number[], seat: Seat): boolean {
  return pitIndexes(seat).every((pit) => slots[pit] === 0);
}

function finish(slots: number[]): { slots: number[]; result: GameResult } {
  const finalSlots = [...slots];
  for (const seat of [0, 1] as Seat[]) {
    for (const pit of pitIndexes(seat)) {
      finalSlots[storeIndex(seat)] += finalSlots[pit];
      finalSlots[pit] = 0;
    }
  }
  const host = finalSlots[storeIndex(0)];
  const guest = finalSlots[storeIndex(1)];
  if (host === guest) {
    return { slots: finalSlots, result: drawResult() };
  }
  return { slots: finalSlots, result: winResult(host > guest ? 0 : 1) };
}

export const mancalaEngine: GameEngine<MancalaState, EmptySecret> = {
  createInitialState(startingSeat) {
    const slots = Array.from({ length: TOTAL_SLOTS }, (_, index) =>
      index === storeIndex(0) || index === storeIndex(1) ? 0 : SEEDS_PER_PIT,
    );
    return {
      state: { slots, turnSeat: startingSeat, startingSeat, lastSown: [], extraTurn: false, lastCapture: null, result: ongoingResult() },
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
    const pit = readIntegerField(move, "pit", 0, TOTAL_SLOTS - 1);
    if (pit === null || !pitIndexes(seat).includes(pit)) {
      return moveFailed("Pick one of your own pits.");
    }
    if (state.slots[pit] === 0) {
      return moveFailed("That pit is empty.");
    }

    const slots = [...state.slots];
    let seeds = slots[pit];
    slots[pit] = 0;
    let position = pit;
    const lastSown: number[] = [];
    const opponentStore = storeIndex(otherSeat(seat));
    while (seeds > 0) {
      position = (position + 1) % TOTAL_SLOTS;
      if (position === opponentStore) {
        continue;
      }
      slots[position] += 1;
      lastSown.push(position);
      seeds -= 1;
    }

    let lastCapture: number | null = null;
    const landedOnOwnEmptyPit = pitIndexes(seat).includes(position) && slots[position] === 1;
    if (landedOnOwnEmptyPit && slots[oppositePit(position)] > 0) {
      lastCapture = oppositePit(position);
      slots[storeIndex(seat)] += slots[position] + slots[lastCapture];
      slots[position] = 0;
      slots[lastCapture] = 0;
    }

    const extraTurn = position === storeIndex(seat);
    const base = { ...state, slots, lastSown, lastCapture, extraTurn };

    if (sideIsEmpty(slots, 0) || sideIsEmpty(slots, 1)) {
      const finished = finish(slots);
      return { ok: true, secret, state: { ...base, slots: finished.slots, extraTurn: false, result: finished.result } };
    }
    return { ok: true, secret, state: { ...base, turnSeat: extraTurn ? seat : otherSeat(seat) } };
  },
};
