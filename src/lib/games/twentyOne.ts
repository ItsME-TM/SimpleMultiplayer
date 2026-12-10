import { shuffle } from "./random";
import { drawResult, moveFailed, ongoingResult, otherSeat, readStringField, winResult } from "./shared";
import type { BaseGameState, GameEngine, GameResult, Seat } from "./types";

export const TWENTY_ONE_TARGET = 21;
const DECK_SIZE = 52;
const STARTING_CARDS = 2;

/** Cards are 0-51: rank = card % 13 (0 = Ace … 12 = King), suit = floor(card / 13). */
export type PlayingCard = number;

/** Both hands are face up. Only the order of the deck is secret. */
export interface TwentyOneState extends BaseGameState {
  hands: [PlayingCard[], PlayingCard[]];
  standing: [boolean, boolean];
  turnSeat: Seat;
  lastAction: { seat: Seat; kind: "hit" | "stand" } | null;
}

export interface TwentyOneSecret {
  deck: PlayingCard[];
}

export interface TwentyOneMove {
  action: "hit" | "stand";
}

function cardValue(card: PlayingCard): number {
  const rank = card % 13;
  if (rank === 0) {
    return 1;
  }
  return Math.min(rank + 1, 10);
}

/** Best total for a hand: one Ace counts as 11 when that doesn't bust. */
export function handTotal(hand: PlayingCard[]): number {
  const total = hand.reduce((sum, card) => sum + cardValue(card), 0);
  const hasAce = hand.some((card) => card % 13 === 0);
  return hasAce && total + 10 <= TWENTY_ONE_TARGET ? total + 10 : total;
}

function compareHands(hands: [PlayingCard[], PlayingCard[]]): GameResult {
  const host = handTotal(hands[0]);
  const guest = handTotal(hands[1]);
  if (host === guest) {
    return drawResult();
  }
  return winResult(host > guest ? 0 : 1);
}

/** Moves play to whoever is still drawing, or settles the game when both are done. */
function advance(state: TwentyOneState, seat: Seat): TwentyOneState {
  const opponent = otherSeat(seat);
  if (state.standing[0] && state.standing[1]) {
    return { ...state, result: compareHands(state.hands) };
  }
  return { ...state, turnSeat: state.standing[opponent] ? seat : opponent };
}

export const twentyOneEngine: GameEngine<TwentyOneState, TwentyOneSecret> = {
  createInitialState(startingSeat) {
    const deck = shuffle(Array.from({ length: DECK_SIZE }, (_, card) => card));
    const hands: [PlayingCard[], PlayingCard[]] = [deck.splice(0, STARTING_CARDS), deck.splice(0, STARTING_CARDS)];
    // A player dealt 21 stands automatically.
    const standing: [boolean, boolean] = [
      handTotal(hands[0]) === TWENTY_ONE_TARGET,
      handTotal(hands[1]) === TWENTY_ONE_TARGET,
    ];
    const state: TwentyOneState = {
      hands,
      standing,
      turnSeat: startingSeat,
      startingSeat,
      lastAction: null,
      result: ongoingResult(),
    };
    const firstToAct = standing[startingSeat] ? advance(state, startingSeat) : state;
    return { state: firstToAct, secret: { deck } };
  },

  applyMove(state, secret, seat, move) {
    if (state.result.status !== "ongoing") {
      return moveFailed("The game is already over.");
    }
    if (state.turnSeat !== seat) {
      return moveFailed("It's not your turn.");
    }
    const action = readStringField(move, "action");

    if (action === "stand") {
      const standing: [boolean, boolean] = [...state.standing];
      standing[seat] = true;
      return { ok: true, secret, state: advance({ ...state, standing, lastAction: { seat, kind: "stand" } }, seat) };
    }

    if (action === "hit") {
      const deck = [...secret.deck];
      const card = deck.shift();
      if (card === undefined) {
        return moveFailed("The deck is empty.");
      }
      const hands: [PlayingCard[], PlayingCard[]] = [[...state.hands[0]], [...state.hands[1]]];
      hands[seat].push(card);
      const total = handTotal(hands[seat]);
      const next = { ...state, hands, lastAction: { seat, kind: "hit" as const } };

      if (total > TWENTY_ONE_TARGET) {
        return { ok: true, secret: { deck }, state: { ...next, result: winResult(otherSeat(seat)) } };
      }
      if (total === TWENTY_ONE_TARGET) {
        const standing: [boolean, boolean] = [...state.standing];
        standing[seat] = true;
        return { ok: true, secret: { deck }, state: advance({ ...next, standing }, seat) };
      }
      // Players alternate draws while both are still in.
      return { ok: true, secret: { deck }, state: advance(next, seat) };
    }

    return moveFailed("Choose hit or stand.");
  },
};
