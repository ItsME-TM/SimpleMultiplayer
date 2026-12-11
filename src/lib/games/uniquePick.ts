import { moveFailed, ongoingResult, readIntegerField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

export const UNIQUE_PICK_MAX = 10;
export const UNIQUE_PICK_TARGET = 15;

export interface UniquePickReveal {
  round: number;
  /** What every seat picked that round. */
  picks: number[];
  /** Seat that picked the lowest number nobody else picked, or null when every number was shared. */
  winnerSeat: Seat | null;
}

/**
 * Every round each player secretly picks 1-10. The lowest number that only one player picked
 * wins, and that player scores its value. First to 15 points wins.
 */
export interface UniquePickState extends BaseGameState {
  round: number;
  hasChosen: boolean[];
  scores: number[];
  lastReveal: UniquePickReveal | null;
  target: number;
}

export interface UniquePickMove {
  pick: number;
}

interface UniquePickSecret {
  picks: (number | null)[];
}

/** The seat holding the lowest number nobody else picked, or null. */
export function uniqueWinner(picks: number[]): Seat | null {
  let winner: Seat | null = null;
  picks.forEach((pick, seat) => {
    const isUnique = picks.filter((other) => other === pick).length === 1;
    if (isUnique && (winner === null || pick < picks[winner])) {
      winner = seat;
    }
  });
  return winner;
}

export const uniquePickEngine: GameEngine<UniquePickState, UniquePickSecret> = {
  createInitialState(startingSeat, playerCount = 3) {
    return {
      state: {
        round: 1,
        hasChosen: Array.from({ length: playerCount }, () => false),
        scores: Array.from({ length: playerCount }, () => 0),
        lastReveal: null,
        target: UNIQUE_PICK_TARGET,
        startingSeat,
        result: ongoingResult(),
      },
      secret: { picks: Array.from({ length: playerCount }, () => null) },
    };
  },

  applyMove(state, secret, seat, move) {
    if (state.result.status !== "ongoing") {
      return moveFailed("The game is already over.");
    }
    if (state.hasChosen[seat]) {
      return moveFailed("You already picked this round.");
    }
    const pick = readIntegerField(move, "pick", 1, UNIQUE_PICK_MAX);
    if (pick === null) {
      return moveFailed(`Pick a number from 1 to ${UNIQUE_PICK_MAX}.`);
    }

    const picks = [...secret.picks];
    picks[seat] = pick;
    const hasChosen = [...state.hasChosen];
    hasChosen[seat] = true;

    if (!hasChosen.every(Boolean)) {
      return { ok: true, secret: { picks }, state: { ...state, hasChosen } };
    }

    // Everyone has picked: reveal and score.
    const revealed = picks.map((value) => value ?? 0);
    const winnerSeat = uniqueWinner(revealed);
    const scores = [...state.scores];
    if (winnerSeat !== null) {
      scores[winnerSeat] += revealed[winnerSeat];
    }
    const next: UniquePickState = {
      ...state,
      round: state.round + 1,
      hasChosen: hasChosen.map(() => false),
      scores,
      lastReveal: { round: state.round, picks: revealed, winnerSeat },
    };
    const emptyPicks = picks.map(() => null);
    if (winnerSeat !== null && scores[winnerSeat] >= state.target) {
      return { ok: true, secret: { picks: emptyPicks }, state: { ...next, round: state.round, result: winResult(winnerSeat) } };
    }
    return { ok: true, secret: { picks: emptyPicks }, state: next };
  },

  getPrivateView(secret, seat) {
    return { pick: secret.picks[seat] ?? null };
  },
};
