import { fullDeck, isCardNumber, rankOf } from "./cards";
import { shuffle } from "./random";
import { moveFailed, nextSeat, ongoingResult, readStringField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

/**
 * I Doubt It: the whole deck is dealt. Players take turns playing 1-4 cards face down and
 * claiming they are all the rank that's due (aces first, then 2s, 3s … kings, then aces again).
 * Instead of playing, you can doubt the last claim: the cards are turned over and whoever was
 * wrong picks up the whole pile. Empty your hand (and survive the doubt) to win.
 */
export const MAX_CARDS_PER_PLAY = 4;

export interface DoubtReveal {
  doubter: Seat;
  claimer: Seat;
  cards: number[];
  rank: number;
  wasLie: boolean;
  /** Who picked up the pile. */
  loser: Seat;
  pileSize: number;
}

export interface IDoubtItState extends BaseGameState {
  handSizes: number[];
  pileSize: number;
  /** Rank the next play must claim: 1 = ace … 13 = king. */
  rankDue: number;
  turnSeat: Seat;
  /** The last claim, which the player to move may doubt. */
  lastClaim: { seat: Seat; count: number; rank: number } | null;
  lastReveal: DoubtReveal | null;
  /** A player who just played their last card: they win unless the next player doubts and catches them. */
  pendingWinner: Seat | null;
}

export type IDoubtItMove = { action: "play"; cards: number[] } | { action: "doubt" } | { action: "accept" };

interface IDoubtItSecret {
  hands: number[][];
  pile: number[];
  /** The cards of the last claim (on top of the pile). */
  lastCards: number[];
}

export interface IDoubtItPrivateView {
  hand: number[];
}

function sortHand(hand: number[]): number[] {
  return [...hand].sort((a, b) => rankOf(a) - rankOf(b) || a - b);
}

function nextRank(rank: number): number {
  return rank === 13 ? 1 : rank + 1;
}

function readCards(move: unknown): number[] | null {
  const value = typeof move === "object" && move !== null ? (move as Record<string, unknown>).cards : undefined;
  if (!Array.isArray(value) || !value.every(isCardNumber)) {
    return null;
  }
  return new Set(value).size === value.length ? (value as number[]) : null;
}

export const iDoubtItEngine: GameEngine<IDoubtItState, IDoubtItSecret> = {
  createInitialState(startingSeat, playerCount = 3) {
    const deck = shuffle(fullDeck());
    const hands: number[][] = Array.from({ length: playerCount }, () => []);
    deck.forEach((card, index) => hands[(startingSeat + index) % playerCount].push(card));
    return {
      state: {
        handSizes: hands.map((hand) => hand.length),
        pileSize: 0,
        rankDue: 1,
        turnSeat: startingSeat,
        lastClaim: null,
        lastReveal: null,
        pendingWinner: null,
        startingSeat,
        result: ongoingResult(),
      },
      secret: { hands: hands.map(sortHand), pile: [], lastCards: [] },
    };
  },

  applyMove(state, secret, seat, move) {
    if (state.result.status !== "ongoing") {
      return moveFailed("The game is already over.");
    }
    if (state.turnSeat !== seat) {
      return moveFailed("It's not your turn.");
    }
    const playerCount = state.handSizes.length;
    const action = readStringField(move, "action");

    if (action === "accept") {
      if (state.pendingWinner === null) {
        return moveFailed("There's nothing to accept.");
      }
      return { ok: true, secret, state: { ...state, result: winResult(state.pendingWinner) } };
    }

    if (action === "doubt") {
      const claim = state.lastClaim;
      if (!claim) {
        return moveFailed("There's no claim to doubt yet.");
      }
      const wasLie = secret.lastCards.some((card) => rankOf(card) !== claim.rank);
      const loser = wasLie ? claim.seat : seat;
      const hands = secret.hands.map((hand, index) => (index === loser ? sortHand([...hand, ...secret.pile]) : hand));
      const reveal: DoubtReveal = {
        doubter: seat,
        claimer: claim.seat,
        cards: secret.lastCards,
        rank: claim.rank,
        wasLie,
        loser,
        pileSize: secret.pile.length,
      };
      const next: IDoubtItState = {
        ...state,
        handSizes: hands.map((hand) => hand.length),
        pileSize: 0,
        lastClaim: null,
        lastReveal: reveal,
        pendingWinner: null,
      };
      // Caught a player on their last cards telling the truth: they win.
      if (!wasLie && state.pendingWinner === claim.seat) {
        return { ok: true, secret: { hands, pile: [], lastCards: [] }, state: { ...next, result: winResult(claim.seat) } };
      }
      // The doubter keeps the turn and plays next.
      return { ok: true, secret: { hands, pile: [], lastCards: [] }, state: next };
    }

    if (action !== "play") {
      return moveFailed("Play cards or doubt the last claim.");
    }
    if (state.pendingWinner !== null) {
      return moveFailed(`Doubt the last claim, or accept that they won.`);
    }
    const cards = readCards(move);
    const hand = secret.hands[seat];
    if (!cards || cards.length === 0 || cards.length > MAX_CARDS_PER_PLAY) {
      return moveFailed(`Play 1 to ${MAX_CARDS_PER_PLAY} cards.`);
    }
    if (!cards.every((card) => hand.includes(card))) {
      return moveFailed("Those cards aren't all in your hand.");
    }
    const hands = secret.hands.map((held, index) => (index === seat ? held.filter((card) => !cards.includes(card)) : held));
    const pile = [...secret.pile, ...cards];
    const handSizes = hands.map((held) => held.length);
    return {
      ok: true,
      secret: { hands, pile, lastCards: cards },
      state: {
        ...state,
        handSizes,
        pileSize: pile.length,
        lastClaim: { seat, count: cards.length, rank: state.rankDue },
        lastReveal: null,
        rankDue: nextRank(state.rankDue),
        pendingWinner: handSizes[seat] === 0 ? seat : null,
        turnSeat: nextSeat(seat, playerCount),
      },
    };
  },

  getPrivateView(secret, seat): IDoubtItPrivateView {
    return { hand: secret.hands[seat] ?? [] };
  },
};
