import { shuffle } from "./random";
import { moveFailed, nextSeat, ongoingResult, readIntegerField, readStringField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

/**
 * Cards are numbers 0-51: suit = Math.floor(card / 13), rank = card % 13 + 1 (1 = ace, 13 = king).
 * A suit's row starts with its 7, then grows one card at a time down to the ace and up to the king.
 */
export const SUITS = ["♠", "♥", "♦", "♣"] as const;
export const SEVEN_RANK = 7;
const DECK_SIZE = 52;

export function cardSuit(card: number): number {
  return Math.floor(card / 13);
}

export function cardRank(card: number): number {
  return (card % 13) + 1;
}

/** Lowest and highest rank played in one suit's row, or null before its 7 is played. */
export type SuitRow = { low: number; high: number } | null;

export function isPlayable(card: number, rows: SuitRow[]): boolean {
  const rank = cardRank(card);
  const row = rows[cardSuit(card)];
  if (!row) {
    return rank === SEVEN_RANK;
  }
  return rank === row.low - 1 || rank === row.high + 1;
}

export interface CardChainLastAction {
  seat: Seat;
  /** The card played, or null for a pass. */
  card: number | null;
}

/** Card Chain: play onto the rows built out from the 7s. Can't play? Pass. Empty your hand first to win. */
export interface CardChainState extends BaseGameState {
  rows: SuitRow[];
  handSizes: number[];
  turnSeat: Seat;
  lastAction: CardChainLastAction | null;
}

export type CardChainMove = { action: "play"; card: number } | { action: "pass" };

interface CardChainSecret {
  hands: number[][];
}

export interface CardChainPrivateView {
  hand: number[];
}

export const cardChainEngine: GameEngine<CardChainState, CardChainSecret> = {
  createInitialState(startingSeat, playerCount = 3) {
    const deck = shuffle(Array.from({ length: DECK_SIZE }, (_, card) => card));
    const hands: number[][] = Array.from({ length: playerCount }, () => []);
    // Deal round the table starting with the first player, so they never hold fewer cards.
    deck.forEach((card, index) => hands[(startingSeat + index) % playerCount].push(card));
    hands.forEach((hand) => hand.sort((a, b) => a - b));
    return {
      state: {
        rows: SUITS.map(() => null),
        handSizes: hands.map((hand) => hand.length),
        turnSeat: startingSeat,
        lastAction: null,
        startingSeat,
        result: ongoingResult(),
      },
      secret: { hands },
    };
  },

  applyMove(state, secret, seat, move) {
    if (state.result.status !== "ongoing") {
      return moveFailed("The game is already over.");
    }
    if (state.turnSeat !== seat) {
      return moveFailed("It's not your turn.");
    }
    const hand = secret.hands[seat];
    const action = readStringField(move, "action");
    const playerCount = state.handSizes.length;

    if (action === "pass") {
      if (hand.some((card) => isPlayable(card, state.rows))) {
        return moveFailed("You have a card you can play.");
      }
      return {
        ok: true,
        secret,
        state: { ...state, turnSeat: nextSeat(seat, playerCount), lastAction: { seat, card: null } },
      };
    }

    if (action !== "play") {
      return moveFailed("Play a card or pass.");
    }
    const card = readIntegerField(move, "card", 0, DECK_SIZE - 1);
    if (card === null || !hand.includes(card)) {
      return moveFailed("That card isn't in your hand.");
    }
    if (!isPlayable(card, state.rows)) {
      return moveFailed("That card doesn't fit on the table yet.");
    }

    const rank = cardRank(card);
    const rows = [...state.rows];
    const row = rows[cardSuit(card)];
    rows[cardSuit(card)] = row ? { low: Math.min(row.low, rank), high: Math.max(row.high, rank) } : { low: rank, high: rank };
    const hands = secret.hands.map((cards, index) => (index === seat ? cards.filter((held) => held !== card) : cards));
    const handSizes = hands.map((cards) => cards.length);
    const next: CardChainState = { ...state, rows, handSizes, lastAction: { seat, card } };

    if (handSizes[seat] === 0) {
      return { ok: true, secret: { hands }, state: { ...next, result: winResult(seat) } };
    }
    return { ok: true, secret: { hands }, state: { ...next, turnSeat: nextSeat(seat, playerCount) } };
  },

  getPrivateView(secret, seat): CardChainPrivateView {
    return { hand: secret.hands[seat] ?? [] };
  },
};
