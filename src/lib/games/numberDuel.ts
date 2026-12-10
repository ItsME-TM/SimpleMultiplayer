import { moveFailed, ongoingResult, otherSeat, readIntegerField, readStringField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

export const NUMBER_DUEL_MIN = 1;
export const NUMBER_DUEL_MAX = 100;

export type NumberDuelPhase = "picking" | "guessing";
export type GuessHint = "higher" | "lower" | "correct";

export interface NumberDuelGuess {
  seat: Seat;
  guess: number;
  /** How the guess compares to the opponent's secret number. */
  hint: GuessHint;
}

/** Public state: who has picked and every guess, never the secret numbers (until the end). */
export interface NumberDuelState extends BaseGameState {
  phase: NumberDuelPhase;
  hasPicked: [boolean, boolean];
  /** null while players are still picking. */
  turnSeat: Seat | null;
  guesses: NumberDuelGuess[];
  /** Both secret numbers, filled in only when the game is over. */
  revealedNumbers: [number, number] | null;
}

export interface NumberDuelSecret {
  numbers: [number | null, number | null];
}

export type NumberDuelMove = { type: "pick"; number: number } | { type: "guess"; number: number };

export interface NumberDuelPrivateView {
  myNumber: number | null;
}

function applyPick(state: NumberDuelState, secret: NumberDuelSecret, seat: Seat, number: number) {
  if (state.phase !== "picking") {
    return moveFailed("Numbers are already picked.");
  }
  if (state.hasPicked[seat]) {
    return moveFailed("You already picked your number.");
  }

  const numbers: NumberDuelSecret["numbers"] = [...secret.numbers];
  numbers[seat] = number;
  const hasPicked: [boolean, boolean] = [...state.hasPicked];
  hasPicked[seat] = true;

  const bothPicked = hasPicked[0] && hasPicked[1];
  return {
    ok: true as const,
    secret: { numbers },
    state: {
      ...state,
      hasPicked,
      phase: bothPicked ? ("guessing" as const) : state.phase,
      turnSeat: bothPicked ? state.startingSeat : null,
    },
  };
}

function applyGuess(state: NumberDuelState, secret: NumberDuelSecret, seat: Seat, guess: number) {
  if (state.phase !== "guessing") {
    return moveFailed("Wait until both players have picked.");
  }
  if (state.turnSeat !== seat) {
    return moveFailed("It's not your turn.");
  }

  const target = secret.numbers[otherSeat(seat)];
  const myNumber = secret.numbers[seat];
  if (target === null || myNumber === null) {
    return moveFailed("Numbers are missing. Start a rematch.");
  }

  const hint: GuessHint = guess === target ? "correct" : guess < target ? "higher" : "lower";
  const guesses = [...state.guesses, { seat, guess, hint }];

  if (hint === "correct") {
    const revealedNumbers: [number, number] = seat === 0 ? [myNumber, target] : [target, myNumber];
    return {
      ok: true as const,
      secret,
      state: { ...state, guesses, revealedNumbers, result: winResult(seat) },
    };
  }
  return { ok: true as const, secret, state: { ...state, guesses, turnSeat: otherSeat(seat) } };
}

/** Each player hides a number; take turns guessing the other's with higher/lower hints. */
export const numberDuelEngine: GameEngine<NumberDuelState, NumberDuelSecret> = {
  createInitialState(startingSeat) {
    return {
      state: {
        phase: "picking",
        hasPicked: [false, false],
        turnSeat: null,
        guesses: [],
        revealedNumbers: null,
        startingSeat,
        result: ongoingResult(),
      },
      secret: { numbers: [null, null] },
    };
  },

  applyMove(state, secret, seat, move) {
    if (state.result.status !== "ongoing") {
      return moveFailed("The game is already over.");
    }

    const number = readIntegerField(move, "number", NUMBER_DUEL_MIN, NUMBER_DUEL_MAX);
    if (number === null) {
      return moveFailed(`Pick a whole number from ${NUMBER_DUEL_MIN} to ${NUMBER_DUEL_MAX}.`);
    }

    const type = readStringField(move, "type");
    if (type === "pick") {
      return applyPick(state, secret, seat, number);
    }
    if (type === "guess") {
      return applyGuess(state, secret, seat, number);
    }
    return moveFailed("Unknown move.");
  },

  getPrivateView(secret, seat): NumberDuelPrivateView {
    return { myNumber: secret.numbers[seat] };
  },
};
