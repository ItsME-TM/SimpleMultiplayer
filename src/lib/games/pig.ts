import { rollDie } from "./random";
import { moveFailed, nextSeat, ongoingResult, readStringField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

export const PIG_TARGET = 50;
/** Rolling this number wipes out the points from the current turn. */
export const PIG_BUST_FACE = 1;

export interface PigLastAction {
  seat: Seat;
  kind: "roll" | "hold";
  roll: number | null;
  /** Points banked on hold, or lost on a bust. */
  points: number;
}

export interface PigState extends BaseGameState {
  /** Banked points per seat (2 to 4 players). */
  scores: number[];
  turnTotal: number;
  turnSeat: Seat;
  lastAction: PigLastAction | null;
  target: number;
}

export interface PigMove {
  action: "roll" | "hold";
}

type EmptySecret = Record<string, never>;

export const pigEngine: GameEngine<PigState, EmptySecret> = {
  createInitialState(startingSeat, playerCount = 2) {
    return {
      state: {
        scores: Array.from({ length: playerCount }, () => 0),
        turnTotal: 0,
        turnSeat: startingSeat,
        startingSeat,
        lastAction: null,
        target: PIG_TARGET,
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
    const action = readStringField(move, "action");

    if (action === "roll") {
      const roll = rollDie();
      if (roll === PIG_BUST_FACE) {
        return {
          ok: true,
          secret,
          state: {
            ...state,
            turnTotal: 0,
            turnSeat: nextSeat(seat, state.scores.length),
            lastAction: { seat, kind: "roll", roll, points: state.turnTotal },
          },
        };
      }
      const turnTotal = state.turnTotal + roll;
      const lastAction: PigLastAction = { seat, kind: "roll", roll, points: 0 };
      // Reaching the target ends the game at once, no need to hold.
      if (state.scores[seat] + turnTotal >= state.target) {
        const scores = [...state.scores];
        scores[seat] += turnTotal;
        return { ok: true, secret, state: { ...state, scores, turnTotal: 0, lastAction, result: winResult(seat) } };
      }
      return { ok: true, secret, state: { ...state, turnTotal, lastAction } };
    }

    if (action === "hold") {
      if (state.turnTotal === 0) {
        return moveFailed("Roll at least once before you hold.");
      }
      const scores = [...state.scores];
      scores[seat] += state.turnTotal;
      return {
        ok: true,
        secret,
        state: {
          ...state,
          scores,
          turnTotal: 0,
          turnSeat: nextSeat(seat, state.scores.length),
          lastAction: { seat, kind: "hold", roll: null, points: state.turnTotal },
        },
      };
    }

    return moveFailed("Choose roll or hold.");
  },
};
