import { CARD_SUITS, fullDeck, rankOf, suitOf } from "./cards";
import { shuffle } from "./random";
import { drawResult, moveFailed, nextSeat, ongoingResult, readIntegerField, readStringField, winResult } from "./shared";
import type { BaseGameState, GameEngine, GameResult, Seat } from "./types";

/**
 * Crazy Eights: play a card that matches the top of the pile by suit or by number. Eights are
 * wild and let you name the next suit. Can't (or don't want to) play? Draw one card, then play
 * it or any other card if you can, or pass. First to empty their hand wins.
 */
export const EIGHT_RANK = 8;
const HAND_SIZE_TWO_PLAYERS = 7;
const HAND_SIZE_MORE_PLAYERS = 5;

export interface CrazyEightsLastAction {
  seat: Seat;
  kind: "play" | "draw" | "pass";
  card: number | null;
  /** The suit named with an eight. */
  suit: number | null;
}

export interface CrazyEightsState extends BaseGameState {
  topCard: number;
  /** The suit to follow: the top card's, or the one named with an eight. */
  activeSuit: number;
  handSizes: number[];
  drawPileSize: number;
  /** Played cards under the top card; they are reshuffled into the draw pile when it runs out. */
  discardSize: number;
  turnSeat: Seat;
  /** The player to move has already drawn this turn. */
  hasDrawn: boolean;
  /** Passes in a row; when everyone passes the game is blocked. */
  passesInRow: number;
  lastAction: CrazyEightsLastAction | null;
  endReason: "emptied" | "blocked" | null;
}

export type CrazyEightsMove =
  | { action: "play"; card: number; suit?: number }
  | { action: "draw" }
  | { action: "pass" };

interface CrazyEightsSecret {
  hands: number[][];
  drawPile: number[];
  /** Played cards under the top card, reshuffled into the draw pile when it runs out. */
  discards: number[];
}

export interface CrazyEightsPrivateView {
  hand: number[];
}

export function canPlayCard(card: number, state: Pick<CrazyEightsState, "topCard" | "activeSuit">): boolean {
  return rankOf(card) === EIGHT_RANK || suitOf(card) === state.activeSuit || rankOf(card) === rankOf(state.topCard);
}

function sortHand(hand: number[]): number[] {
  return [...hand].sort((a, b) => a - b);
}

/** Blocked game: fewest cards left wins; a tie for fewest is a draw. */
function blockedResult(handSizes: number[]): GameResult {
  const fewest = Math.min(...handSizes);
  const leaders = handSizes.flatMap((size, seat) => (size === fewest ? [seat] : []));
  return leaders.length === 1 ? winResult(leaders[0]) : drawResult();
}

export const crazyEightsEngine: GameEngine<CrazyEightsState, CrazyEightsSecret> = {
  createInitialState(startingSeat, playerCount = 2) {
    const deck = shuffle(fullDeck());
    const handSize = playerCount === 2 ? HAND_SIZE_TWO_PLAYERS : HAND_SIZE_MORE_PLAYERS;
    const hands = Array.from({ length: playerCount }, () => sortHand(deck.splice(0, handSize)));
    const topCard = deck.shift()!;
    return {
      state: {
        topCard,
        activeSuit: suitOf(topCard),
        handSizes: hands.map((hand) => hand.length),
        drawPileSize: deck.length,
        discardSize: 0,
        turnSeat: startingSeat,
        hasDrawn: false,
        passesInRow: 0,
        lastAction: null,
        endReason: null,
        startingSeat,
        result: ongoingResult(),
      },
      secret: { hands, drawPile: deck, discards: [] },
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
    const hand = secret.hands[seat];
    const action = readStringField(move, "action");

    if (action === "draw") {
      if (state.hasDrawn) {
        return moveFailed("You already drew. Play a card or pass.");
      }
      let drawPile = secret.drawPile;
      let discards = secret.discards;
      if (drawPile.length === 0) {
        drawPile = shuffle(discards);
        discards = [];
      }
      if (drawPile.length === 0) {
        return moveFailed("No cards left to draw. Play a card or pass.");
      }
      const [card, ...rest] = drawPile;
      const hands = secret.hands.map((cards, index) => (index === seat ? sortHand([...cards, card]) : cards));
      return {
        ok: true,
        secret: { hands, drawPile: rest, discards },
        state: {
          ...state,
          handSizes: hands.map((cards) => cards.length),
          drawPileSize: rest.length,
          discardSize: discards.length,
          hasDrawn: true,
          lastAction: { seat, kind: "draw", card: null, suit: null },
        },
      };
    }

    if (action === "pass") {
      const nothingToDraw = secret.drawPile.length === 0 && secret.discards.length === 0;
      if (!state.hasDrawn && !nothingToDraw) {
        return moveFailed("Draw a card before you pass.");
      }
      // Only passes with nothing left to draw count towards a blocked game.
      const passesInRow = nothingToDraw ? state.passesInRow + 1 : 0;
      const next: CrazyEightsState = {
        ...state,
        passesInRow,
        hasDrawn: false,
        turnSeat: nextSeat(seat, playerCount),
        lastAction: { seat, kind: "pass", card: null, suit: null },
      };
      if (nothingToDraw && passesInRow >= playerCount) {
        return { ok: true, secret, state: { ...next, endReason: "blocked", result: blockedResult(state.handSizes) } };
      }
      return { ok: true, secret, state: next };
    }

    if (action !== "play") {
      return moveFailed("Play a card, draw or pass.");
    }
    const card = readIntegerField(move, "card", 0, 51);
    if (card === null || !hand.includes(card)) {
      return moveFailed("That card isn't in your hand.");
    }
    if (!canPlayCard(card, state)) {
      return moveFailed(`Play a ${CARD_SUITS[state.activeSuit]} card, a matching number, or an 8.`);
    }
    let activeSuit = suitOf(card);
    if (rankOf(card) === EIGHT_RANK) {
      const named = readIntegerField(move, "suit", 0, CARD_SUITS.length - 1);
      if (named === null) {
        return moveFailed("Name a suit for your 8.");
      }
      activeSuit = named;
    }

    const hands = secret.hands.map((cards, index) => (index === seat ? cards.filter((held) => held !== card) : cards));
    const handSizes = hands.map((cards) => cards.length);
    const next: CrazyEightsState = {
      ...state,
      topCard: card,
      activeSuit,
      discardSize: state.discardSize + 1,
      handSizes,
      hasDrawn: false,
      passesInRow: 0,
      turnSeat: nextSeat(seat, playerCount),
      lastAction: { seat, kind: "play", card, suit: rankOf(card) === EIGHT_RANK ? activeSuit : null },
    };
    const nextSecret = { hands, drawPile: secret.drawPile, discards: [...secret.discards, state.topCard] };
    if (handSizes[seat] === 0) {
      return { ok: true, secret: nextSecret, state: { ...next, turnSeat: seat, endReason: "emptied", result: winResult(seat) } };
    }
    return { ok: true, secret: nextSecret, state: next };
  },

  getPrivateView(secret, seat): CrazyEightsPrivateView {
    return { hand: secret.hands[seat] ?? [] };
  },
};
