import { CLUBS, cardOf, DIAMONDS, fullDeck, HEARTS, rankOf, SPADES, suitOf } from "./cards";
import { shuffle } from "./random";
import { drawResult, moveFailed, nextSeat, ongoingResult, readIntegerField, winResult } from "./shared";
import type { BaseGameState, GameEngine, GameResult, Seat } from "./types";

/**
 * Hearts, a trick-taking game for 3-6 players. Every heart you take is 1 point and the queen of
 * spades is 13, and points are bad. Follow the suit that was led if you can. Take every point
 * card in one round ("shoot the moon") and everyone else gets 26 instead. When someone reaches
 * the target, the lowest score wins.
 */
export const HEARTS_TARGET = 50;
export const QUEEN_OF_SPADES = cardOf(SPADES, 12);
export const TWO_OF_CLUBS = cardOf(CLUBS, 2);
const MOON_POINTS = 26;
/** Cards taken out so the deck deals evenly: never a club (the 2 of clubs leads) and never a point card. */
const REMOVAL_ORDER = [cardOf(DIAMONDS, 2), cardOf(SPADES, 2), cardOf(DIAMONDS, 3), cardOf(SPADES, 3)];

export interface TrickPlay {
  seat: Seat;
  card: number;
}

export interface HeartsState extends BaseGameState {
  handSizes: number[];
  turnSeat: Seat;
  /** Cards played to the current trick, in order. */
  trick: TrickPlay[];
  /** The trick just finished, shown until the next one starts. */
  lastTrick: { plays: TrickPlay[]; winnerSeat: Seat } | null;
  heartsBroken: boolean;
  trickNumber: number;
  /** Points taken so far this round. */
  roundPoints: number[];
  /** Game totals from finished rounds. */
  scores: number[];
  round: number;
  /** Points each player added in the round that just ended, and who shot the moon. */
  lastRound: { points: number[]; moonSeat: Seat | null } | null;
  /** Cards removed from the deck so it deals evenly (shown in the rules line). */
  removedCards: number[];
  target: number;
}

export interface HeartsMove {
  card: number;
}

interface HeartsSecret {
  hands: number[][];
}

export interface HeartsPrivateView {
  hand: number[];
}

/** Ace is high in tricks. */
export function trickRank(card: number): number {
  const rank = rankOf(card);
  return rank === 1 ? 14 : rank;
}

export function pointsOf(card: number): number {
  if (card === QUEEN_OF_SPADES) {
    return 13;
  }
  return suitOf(card) === HEARTS ? 1 : 0;
}

function sortHand(hand: number[]): number[] {
  return [...hand].sort((a, b) => suitOf(a) - suitOf(b) || trickRank(a) - trickRank(b));
}

/** Cards this hand may play now. Exported for the board's highlights. */
export function legalCards(hand: number[], state: Pick<HeartsState, "trick" | "heartsBroken" | "trickNumber">): number[] {
  const isFirstTrick = state.trickNumber === 1;
  if (state.trick.length === 0) {
    if (isFirstTrick && hand.includes(TWO_OF_CLUBS)) {
      return [TWO_OF_CLUBS];
    }
    if (!state.heartsBroken) {
      const nonHearts = hand.filter((card) => suitOf(card) !== HEARTS);
      if (nonHearts.length > 0) {
        return nonHearts;
      }
    }
    return hand;
  }
  const leadSuit = suitOf(state.trick[0].card);
  const following = hand.filter((card) => suitOf(card) === leadSuit);
  if (following.length > 0) {
    return following;
  }
  if (isFirstTrick) {
    // No points on the first trick, unless that's all you hold.
    const safe = hand.filter((card) => pointsOf(card) === 0);
    if (safe.length > 0) {
      return safe;
    }
  }
  return hand;
}

function trickWinner(trick: TrickPlay[]): Seat {
  const leadSuit = suitOf(trick[0].card);
  let best = trick[0];
  for (const play of trick) {
    if (suitOf(play.card) === leadSuit && trickRank(play.card) > trickRank(best.card)) {
      best = play;
    }
  }
  return best.seat;
}

function deal(playerCount: number): { hands: number[][]; removedCards: number[]; leader: Seat } {
  const removeCount = fullDeck().length % playerCount;
  const removedCards = REMOVAL_ORDER.slice(0, removeCount);
  const deck = shuffle(fullDeck().filter((card) => !removedCards.includes(card)));
  const handSize = deck.length / playerCount;
  const hands = Array.from({ length: playerCount }, (_, seat) => sortHand(deck.slice(seat * handSize, (seat + 1) * handSize)));
  const leader = hands.findIndex((hand) => hand.includes(TWO_OF_CLUBS));
  return { hands, removedCards, leader };
}

/** Lowest score wins; a tie for lowest is a draw. */
function lowestScoreResult(scores: number[]): GameResult {
  const best = Math.min(...scores);
  const leaders = scores.flatMap((score, seat) => (score === best ? [seat] : []));
  return leaders.length === 1 ? winResult(leaders[0]) : drawResult();
}

function newRoundState(base: Omit<HeartsState, "handSizes" | "turnSeat" | "trick" | "heartsBroken" | "trickNumber" | "roundPoints" | "removedCards">, playerCount: number) {
  const { hands, removedCards, leader } = deal(playerCount);
  const state: HeartsState = {
    ...base,
    handSizes: hands.map((hand) => hand.length),
    turnSeat: leader,
    trick: [],
    heartsBroken: false,
    trickNumber: 1,
    roundPoints: Array(playerCount).fill(0),
    removedCards,
  };
  return { state, secret: { hands } };
}

export const heartsEngine: GameEngine<HeartsState, HeartsSecret> = {
  createInitialState(startingSeat, playerCount = 4) {
    return newRoundState(
      {
        lastTrick: null,
        scores: Array(playerCount).fill(0),
        round: 1,
        lastRound: null,
        target: HEARTS_TARGET,
        startingSeat,
        result: ongoingResult(),
      },
      playerCount,
    );
  },

  applyMove(state, secret, seat, move) {
    if (state.result.status !== "ongoing") {
      return moveFailed("The game is already over.");
    }
    if (state.turnSeat !== seat) {
      return moveFailed("It's not your turn.");
    }
    const card = readIntegerField(move, "card", 0, 51);
    const hand = secret.hands[seat];
    if (card === null || !hand.includes(card)) {
      return moveFailed("That card isn't in your hand.");
    }
    if (!legalCards(hand, state).includes(card)) {
      if (state.trick.length > 0 && hand.some((held) => suitOf(held) === suitOf(state.trick[0].card))) {
        return moveFailed("You must follow the suit that was led.");
      }
      if (state.trickNumber === 1 && state.trick.length === 0) {
        return moveFailed("The 2 of clubs leads the first trick.");
      }
      if (state.trickNumber === 1) {
        return moveFailed("No points on the first trick.");
      }
      return moveFailed("Hearts aren't broken yet. Lead another suit.");
    }

    const playerCount = state.handSizes.length;
    const hands = secret.hands.map((cards, index) => (index === seat ? cards.filter((held) => held !== card) : cards));
    const handSizes = hands.map((cards) => cards.length);
    const trick = [...state.trick, { seat, card }];
    const heartsBroken = state.heartsBroken || suitOf(card) === HEARTS;

    if (trick.length < playerCount) {
      return {
        ok: true,
        secret: { hands },
        state: { ...state, handSizes, trick, heartsBroken, turnSeat: nextSeat(seat, playerCount) },
      };
    }

    // The trick is complete: the highest card of the led suit takes it and leads next.
    const winnerSeat = trickWinner(trick);
    const roundPoints = [...state.roundPoints];
    roundPoints[winnerSeat] += trick.reduce((sum, play) => sum + pointsOf(play.card), 0);
    const afterTrick: HeartsState = {
      ...state,
      handSizes,
      trick: [],
      lastTrick: { plays: trick, winnerSeat },
      heartsBroken,
      roundPoints,
      trickNumber: state.trickNumber + 1,
      turnSeat: winnerSeat,
    };

    if (handSizes.some((size) => size > 0)) {
      return { ok: true, secret: { hands }, state: afterTrick };
    }

    // The round is over: add up, checking for a moon shot.
    const moonSeat = roundPoints.findIndex((points) => points === MOON_POINTS);
    const added = moonSeat === -1 ? roundPoints : roundPoints.map((_, index) => (index === moonSeat ? 0 : MOON_POINTS));
    const scores = state.scores.map((score, index) => score + added[index]);
    const lastRound = { points: added, moonSeat: moonSeat === -1 ? null : moonSeat };

    if (scores.some((score) => score >= state.target)) {
      return {
        ok: true,
        secret: { hands },
        state: { ...afterTrick, scores, lastRound, result: lowestScoreResult(scores) },
      };
    }
    const fresh = newRoundState(
      {
        lastTrick: afterTrick.lastTrick,
        scores,
        round: state.round + 1,
        lastRound,
        target: state.target,
        startingSeat: state.startingSeat,
        result: state.result,
      },
      playerCount,
    );
    return { ok: true, ...fresh };
  },

  getPrivateView(secret, seat): HeartsPrivateView {
    return { hand: secret.hands[seat] ?? [] };
  },
};
