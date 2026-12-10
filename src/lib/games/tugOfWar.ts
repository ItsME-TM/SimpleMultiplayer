import { drawResult, moveFailed, ongoingResult, readIntegerField, winResult } from "./shared";
import type { BaseGameState, GameEngine, GameResult, Seat } from "./types";

export const TUG_STARTING_ENERGY = 50;
/** How far the rope must move from the centre to win. */
export const TUG_STEPS_TO_WIN = 3;
const MAX_ROUNDS = 25;

export interface TugRoundSummary {
  round: number;
  bids: [number, number];
  winnerSeat: Seat | null;
}

/**
 * `rope` is the knot's position: negative = pulled toward seat 0, positive = toward seat 1.
 * Bids are hidden until both players have bid.
 */
export interface TugOfWarState extends BaseGameState {
  round: number;
  rope: number;
  energy: [number, number];
  hasChosen: [boolean, boolean];
  lastRound: TugRoundSummary | null;
  stepsToWin: number;
}

export interface TugOfWarSecret {
  bids: [number | null, number | null];
}

export interface TugOfWarMove {
  bid: number;
}

/** When nobody can win any more, the side the rope leans to wins. */
function leaningResult(rope: number): GameResult {
  if (rope === 0) {
    return drawResult();
  }
  return winResult(rope < 0 ? 0 : 1);
}

export const tugOfWarEngine: GameEngine<TugOfWarState, TugOfWarSecret> = {
  createInitialState(startingSeat) {
    return {
      state: {
        round: 1,
        rope: 0,
        energy: [TUG_STARTING_ENERGY, TUG_STARTING_ENERGY],
        hasChosen: [false, false],
        lastRound: null,
        stepsToWin: TUG_STEPS_TO_WIN,
        startingSeat,
        result: ongoingResult(),
      },
      secret: { bids: [null, null] },
    };
  },

  applyMove(state, secret, seat, move) {
    if (state.result.status !== "ongoing") {
      return moveFailed("The game is already over.");
    }
    if (state.hasChosen[seat]) {
      return moveFailed("You already bid this round.");
    }
    const bid = readIntegerField(move, "bid", 0, state.energy[seat]);
    if (bid === null) {
      return moveFailed(`Bid between 0 and ${state.energy[seat]}.`);
    }

    const bids: TugOfWarSecret["bids"] = [...secret.bids];
    bids[seat] = bid;
    const hasChosen: [boolean, boolean] = [...state.hasChosen];
    hasChosen[seat] = true;
    const hostBid = bids[0];
    const guestBid = bids[1];
    if (hostBid === null || guestBid === null) {
      return { ok: true, state: { ...state, hasChosen }, secret: { bids } };
    }

    // Both bid: the higher bid pulls the rope one step. Everyone spends what they bid.
    const winnerSeat: Seat | null = hostBid === guestBid ? null : hostBid > guestBid ? 0 : 1;
    const rope = winnerSeat === null ? state.rope : state.rope + (winnerSeat === 0 ? -1 : 1);
    const energy: [number, number] = [state.energy[0] - hostBid, state.energy[1] - guestBid];
    const lastRound: TugRoundSummary = { round: state.round, bids: [hostBid, guestBid], winnerSeat };

    let result = state.result;
    if (Math.abs(rope) >= state.stepsToWin) {
      result = winResult(rope < 0 ? 0 : 1);
    } else if ((energy[0] === 0 && energy[1] === 0) || state.round >= MAX_ROUNDS) {
      result = leaningResult(rope);
    }

    return {
      ok: true,
      state: {
        ...state,
        rope,
        energy,
        lastRound,
        result,
        hasChosen: [false, false],
        round: result.status === "ongoing" ? state.round + 1 : state.round,
      },
      secret: { bids: [null, null] },
    };
  },
};
