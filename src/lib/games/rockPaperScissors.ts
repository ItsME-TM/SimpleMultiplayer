import { moveFailed, ongoingResult, readStringField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

export const RPS_WINS_NEEDED = 3;

export const RPS_CHOICES = ["rock", "paper", "scissors"] as const;
export type RpsChoice = (typeof RPS_CHOICES)[number];

/** Each choice and the choice it beats. */
const BEATS: Record<RpsChoice, RpsChoice> = {
  rock: "scissors",
  paper: "rock",
  scissors: "paper",
};

export interface RpsRoundSummary {
  round: number;
  choices: [RpsChoice, RpsChoice];
  winnerSeat: Seat | null;
}

/** Public state: shows WHO has picked, never WHAT they picked until the round is revealed. */
export interface RockPaperScissorsState extends BaseGameState {
  round: number;
  scores: [number, number];
  hasChosen: [boolean, boolean];
  lastRound: RpsRoundSummary | null;
  winsNeeded: number;
}

/** Private state, stored server-side only. */
export interface RockPaperScissorsSecret {
  choices: [RpsChoice | null, RpsChoice | null];
}

export interface RockPaperScissorsMove {
  choice: RpsChoice;
}

function isRpsChoice(value: string | null): value is RpsChoice {
  return value === "rock" || value === "paper" || value === "scissors";
}

function decideRoundWinner(hostChoice: RpsChoice, guestChoice: RpsChoice): Seat | null {
  if (hostChoice === guestChoice) {
    return null;
  }
  return BEATS[hostChoice] === guestChoice ? 0 : 1;
}

export const rockPaperScissorsEngine: GameEngine<RockPaperScissorsState, RockPaperScissorsSecret> = {
  createInitialState(startingSeat) {
    return {
      state: {
        round: 1,
        scores: [0, 0],
        hasChosen: [false, false],
        lastRound: null,
        winsNeeded: RPS_WINS_NEEDED,
        startingSeat,
        result: ongoingResult(),
      },
      secret: { choices: [null, null] },
    };
  },

  applyMove(state, secret, seat, move) {
    if (state.result.status !== "ongoing") {
      return moveFailed("The game is already over.");
    }
    if (state.hasChosen[seat]) {
      return moveFailed("You already picked this round.");
    }

    const choice = readStringField(move, "choice");
    if (!isRpsChoice(choice)) {
      return moveFailed("Pick rock, paper or scissors.");
    }

    const choices: RockPaperScissorsSecret["choices"] = [...secret.choices];
    choices[seat] = choice;
    const hasChosen: [boolean, boolean] = [...state.hasChosen];
    hasChosen[seat] = true;

    const hostChoice = choices[0];
    const guestChoice = choices[1];
    const roundIsComplete = hostChoice !== null && guestChoice !== null;

    if (!roundIsComplete) {
      return { ok: true, state: { ...state, hasChosen }, secret: { choices } };
    }

    // Both players picked: reveal the round and reset for the next one.
    const roundWinner = decideRoundWinner(hostChoice, guestChoice);
    const scores: [number, number] = [...state.scores];
    if (roundWinner !== null) {
      scores[roundWinner] += 1;
    }

    const lastRound: RpsRoundSummary = {
      round: state.round,
      choices: [hostChoice, guestChoice],
      winnerSeat: roundWinner,
    };

    const matchIsWon = roundWinner !== null && scores[roundWinner] >= state.winsNeeded;
    const result = matchIsWon ? winResult(roundWinner) : state.result;

    return {
      ok: true,
      state: {
        ...state,
        scores,
        lastRound,
        result,
        hasChosen: [false, false],
        round: matchIsWon ? state.round : state.round + 1,
      },
      secret: { choices: [null, null] },
    };
  },
};
