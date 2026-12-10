import { shuffle } from "./random";
import { drawResult, moveFailed, ongoingResult, readIntegerField, winResult } from "./shared";
import type { BaseGameState, GameEngine, GameResult, Seat } from "./types";

export const PRIZE_CARD_COUNT = 13;

export interface PrizeRoundSummary {
  round: number;
  prize: number;
  bids: [number, number];
  winnerSeat: Seat | null;
}

/**
 * Each player holds cards 1-13. A prize card is shown, both secretly play a card,
 * and the higher card wins the prize's value. Ties win nothing. Played cards are gone.
 */
export interface PrizeBidState extends BaseGameState {
  round: number;
  currentPrize: number;
  prizesLeft: number;
  hands: [number[], number[]];
  scores: [number, number];
  hasChosen: [boolean, boolean];
  lastRound: PrizeRoundSummary | null;
}

export interface PrizeBidSecret {
  prizeDeck: number[];
  bids: [number | null, number | null];
}

export interface PrizeBidMove {
  card: number;
}

function fullHand(): number[] {
  return Array.from({ length: PRIZE_CARD_COUNT }, (_, index) => index + 1);
}

function finalResult(scores: [number, number]): GameResult {
  if (scores[0] === scores[1]) {
    return drawResult();
  }
  return winResult(scores[0] > scores[1] ? 0 : 1);
}

export const prizeBidEngine: GameEngine<PrizeBidState, PrizeBidSecret> = {
  createInitialState(startingSeat) {
    const [currentPrize, ...prizeDeck] = shuffle(fullHand());
    return {
      state: {
        round: 1,
        currentPrize,
        prizesLeft: prizeDeck.length,
        hands: [fullHand(), fullHand()],
        scores: [0, 0],
        hasChosen: [false, false],
        lastRound: null,
        startingSeat,
        result: ongoingResult(),
      },
      secret: { prizeDeck, bids: [null, null] },
    };
  },

  applyMove(state, secret, seat, move) {
    if (state.result.status !== "ongoing") {
      return moveFailed("The game is already over.");
    }
    if (state.hasChosen[seat]) {
      return moveFailed("You already played a card this round.");
    }
    const card = readIntegerField(move, "card", 1, PRIZE_CARD_COUNT);
    if (card === null || !state.hands[seat].includes(card)) {
      return moveFailed("Play a card from your hand.");
    }

    const bids: PrizeBidSecret["bids"] = [...secret.bids];
    bids[seat] = card;
    const hasChosen: [boolean, boolean] = [...state.hasChosen];
    hasChosen[seat] = true;
    const hostBid = bids[0];
    const guestBid = bids[1];
    if (hostBid === null || guestBid === null) {
      return { ok: true, state: { ...state, hasChosen }, secret: { ...secret, bids } };
    }

    const winnerSeat: Seat | null = hostBid === guestBid ? null : hostBid > guestBid ? 0 : 1;
    const scores: [number, number] = [...state.scores];
    if (winnerSeat !== null) {
      scores[winnerSeat] += state.currentPrize;
    }
    const hands: [number[], number[]] = [
      state.hands[0].filter((held) => held !== hostBid),
      state.hands[1].filter((held) => held !== guestBid),
    ];
    const lastRound: PrizeRoundSummary = {
      round: state.round,
      prize: state.currentPrize,
      bids: [hostBid, guestBid],
      winnerSeat,
    };
    const [nextPrize, ...prizeDeck] = secret.prizeDeck;
    const base = { ...state, scores, hands, lastRound, hasChosen: [false, false] as [boolean, boolean] };

    if (nextPrize === undefined) {
      return {
        ok: true,
        state: { ...base, prizesLeft: 0, result: finalResult(scores) },
        secret: { prizeDeck: [], bids: [null, null] },
      };
    }
    return {
      ok: true,
      state: { ...base, round: state.round + 1, currentPrize: nextPrize, prizesLeft: prizeDeck.length },
      secret: { prizeDeck, bids: [null, null] },
    };
  },
};
