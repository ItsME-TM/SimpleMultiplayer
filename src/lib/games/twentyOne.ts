import { shuffle } from "./random";
import { drawResult, moveFailed, ongoingResult, otherSeat, readStringField, winResult } from "./shared";
import type { BaseGameState, GameEngine, GameResult, Seat } from "./types";

export const TWENTY_ONE_TARGET = 21;
const DECK_SIZE = 52;
const STARTING_CARDS = 2;

/** Cards are 0-51: rank = card % 13 (0 = Ace … 12 = King), suit = floor(card / 13). */
export type PlayingCard = number;

/**
 * Each player gets one face-down "hole" card that only they can see, plus face-up cards.
 * `hands` holds only the face-up cards; the hole cards are revealed in `holeCards` when the game ends.
 */
export interface TwentyOneState extends BaseGameState {
  hands: [PlayingCard[], PlayingCard[]];
  /** Face-down cards, shown once the game is over (null while hidden). */
  holeCards?: [PlayingCard | null, PlayingCard | null];
  standing: [boolean, boolean];
  turnSeat: Seat;
  lastAction: { seat: Seat; kind: "hit" | "stand" } | null;
}

export interface TwentyOneSecret {
  deck: PlayingCard[];
  /** Missing in games started before hole cards existed (then every card is face up). */
  holes?: [PlayingCard, PlayingCard];
}

export interface TwentyOnePrivateView {
  holeCard: PlayingCard | null;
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

/** Hole card plus face-up cards. */
function fullHand(state: TwentyOneState, secret: TwentyOneSecret, seat: Seat): PlayingCard[] {
  const hole = secret.holes?.[seat];
  return hole === undefined ? state.hands[seat] : [hole, ...state.hands[seat]];
}

/** Ends the game, turning the hole cards face up. */
function finish(state: TwentyOneState, secret: TwentyOneSecret, result: GameResult): TwentyOneState {
  return { ...state, holeCards: secret.holes ? [secret.holes[0], secret.holes[1]] : undefined, result };
}

function compareHands(state: TwentyOneState, secret: TwentyOneSecret): GameResult {
  const host = handTotal(fullHand(state, secret, 0));
  const guest = handTotal(fullHand(state, secret, 1));
  if (host === guest) {
    return drawResult();
  }
  return winResult(host > guest ? 0 : 1);
}

/** Moves play to whoever is still drawing, or settles the game when both are done. */
function advance(state: TwentyOneState, secret: TwentyOneSecret, seat: Seat): TwentyOneState {
  const opponent = otherSeat(seat);
  if (state.standing[0] && state.standing[1]) {
    return finish(state, secret, compareHands(state, secret));
  }
  return { ...state, turnSeat: state.standing[opponent] ? seat : opponent };
}

export const twentyOneEngine: GameEngine<TwentyOneState, TwentyOneSecret> = {
  createInitialState(startingSeat) {
    const deck = shuffle(Array.from({ length: DECK_SIZE }, (_, card) => card));
    const holes: [PlayingCard, PlayingCard] = [deck.shift()!, deck.shift()!];
    const hands: [PlayingCard[], PlayingCard[]] = [deck.splice(0, STARTING_CARDS - 1), deck.splice(0, STARTING_CARDS - 1)];
    const secret: TwentyOneSecret = { deck, holes };
    const state: TwentyOneState = {
      hands,
      holeCards: [null, null],
      standing: [false, false],
      turnSeat: startingSeat,
      startingSeat,
      lastAction: null,
      result: ongoingResult(),
    };
    // A player dealt 21 stands automatically.
    const standing: [boolean, boolean] = [
      handTotal(fullHand(state, secret, 0)) === TWENTY_ONE_TARGET,
      handTotal(fullHand(state, secret, 1)) === TWENTY_ONE_TARGET,
    ];
    const dealt = { ...state, standing };
    const firstToAct = standing[startingSeat] ? advance(dealt, secret, startingSeat) : dealt;
    return { state: firstToAct, secret };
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
      return { ok: true, secret, state: advance({ ...state, standing, lastAction: { seat, kind: "stand" } }, secret, seat) };
    }

    if (action === "hit") {
      const deck = [...secret.deck];
      const card = deck.shift();
      if (card === undefined) {
        return moveFailed("The deck is empty.");
      }
      const nextSecret = { ...secret, deck };
      const hands: [PlayingCard[], PlayingCard[]] = [[...state.hands[0]], [...state.hands[1]]];
      hands[seat].push(card);
      const next = { ...state, hands, lastAction: { seat, kind: "hit" as const } };
      const total = handTotal(fullHand(next, nextSecret, seat));

      if (total > TWENTY_ONE_TARGET) {
        return { ok: true, secret: nextSecret, state: finish(next, nextSecret, winResult(otherSeat(seat))) };
      }
      if (total === TWENTY_ONE_TARGET) {
        const standing: [boolean, boolean] = [...state.standing];
        standing[seat] = true;
        return { ok: true, secret: nextSecret, state: advance({ ...next, standing }, nextSecret, seat) };
      }
      // Players alternate draws while both are still in.
      return { ok: true, secret: nextSecret, state: advance(next, nextSecret, seat) };
    }

    return moveFailed("Choose hit or stand.");
  },

  getPrivateView(secret, seat): TwentyOnePrivateView {
    return { holeCard: secret.holes?.[seat] ?? null };
  },
};
