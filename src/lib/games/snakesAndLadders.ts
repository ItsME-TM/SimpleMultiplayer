import { rollDie } from "./random";
import { moveFailed, nextSeat, ongoingResult, readStringField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

export const SNAKES_FINAL_SQUARE = 100;

/** Start square -> end square. Ladders go up, snakes go down. */
export const LADDERS: Record<number, number> = { 3: 22, 8: 30, 28: 55, 36: 44, 51: 67, 58: 77, 71: 92, 80: 99 };
export const SNAKES: Record<number, number> = { 17: 4, 34: 12, 48: 26, 62: 19, 75: 53, 88: 68, 93: 73, 97: 78 };

export interface SnakesLastRoll {
  seat: Seat;
  roll: number;
  /** Square reached by the dice before any snake or ladder. */
  landed: number;
  /** Final square after a snake or ladder (same as landed if neither). */
  final: number;
}

/** Positions start at 0 (off the board) and the first to land exactly on 100 wins. */
export interface SnakesAndLaddersState extends BaseGameState {
  /** Square per seat (2 to 4 players). */
  positions: number[];
  turnSeat: Seat;
  lastRoll: SnakesLastRoll | null;
}

export interface SnakesAndLaddersMove {
  action: "roll";
}

type EmptySecret = Record<string, never>;

export function moveToken(position: number, roll: number): { landed: number; final: number } {
  let landed = position + roll;
  if (landed > SNAKES_FINAL_SQUARE) {
    // Bounce back off the last square.
    landed = SNAKES_FINAL_SQUARE - (landed - SNAKES_FINAL_SQUARE);
  }
  const final = LADDERS[landed] ?? SNAKES[landed] ?? landed;
  return { landed, final };
}

export const snakesAndLaddersEngine: GameEngine<SnakesAndLaddersState, EmptySecret> = {
  createInitialState(startingSeat, playerCount = 2) {
    return {
      state: {
        positions: Array.from({ length: playerCount }, () => 0),         turnSeat: startingSeat,
        startingSeat,
        lastRoll: null,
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
    if (readStringField(move, "action") !== "roll") {
      return moveFailed("Roll the dice.");
    }
    const roll = rollDie();
    const { landed, final } = moveToken(state.positions[seat], roll);
    const positions = [...state.positions];
    positions[seat] = final;
    const next = { ...state, positions, lastRoll: { seat, roll, landed, final }, turnSeat: nextSeat(seat, positions.length) };
    if (final === SNAKES_FINAL_SQUARE) {
      return { ok: true, secret, state: { ...next, turnSeat: seat, result: winResult(seat) } };
    }
    return { ok: true, secret, state: next };
  },
};
