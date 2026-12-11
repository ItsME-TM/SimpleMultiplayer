import { fullDeck, rankOf } from "./cards";
import { shuffle } from "./random";
import { drawResult, moveFailed, nextSeat, ongoingResult, readIntegerField, winResult } from "./shared";
import type { BaseGameState, GameEngine, GameResult, Seat } from "./types";

/**
 * Go Fish: ask another player for a rank you hold. If they have any, they hand them all over and
 * you ask again. If not, "go fish": draw a card, and if it's the rank you asked for you go again.
 * Four of a kind makes a book. When all 13 books are made, the most books wins.
 */
const HAND_SIZE_SMALL_TABLE = 7;
const HAND_SIZE_BIG_TABLE = 5;

export interface GoFishLastAction {
  asker: Seat;
  target: Seat;
  rank: number;
  /** Cards handed over (0 = go fish). */
  got: number;
  /** True when the fished card was the rank asked for. */
  luckyDraw: boolean;
  /** Books completed by this action. */
  newBooks: number[];
}

export interface GoFishState extends BaseGameState {
  handSizes: number[];
  deckSize: number;
  /** Ranks (1-13) each seat has booked. */
  books: number[][];
  turnSeat: Seat;
  lastAction: GoFishLastAction | null;
}

export interface GoFishMove {
  target: Seat;
  rank: number;
}

interface GoFishSecret {
  hands: number[][];
  deck: number[];
}

export interface GoFishPrivateView {
  hand: number[];
}

function sortHand(hand: number[]): number[] {
  return [...hand].sort((a, b) => rankOf(a) - rankOf(b) || a - b);
}

/** Lays down every four-of-a-kind in the hand. */
function takeBooks(hand: number[]): { hand: number[]; books: number[] } {
  const counts = new Map<number, number>();
  hand.forEach((card) => counts.set(rankOf(card), (counts.get(rankOf(card)) ?? 0) + 1));
  const books = [...counts.entries()].filter(([, count]) => count === 4).map(([rank]) => rank);
  return { hand: hand.filter((card) => !books.includes(rankOf(card))), books };
}

function resultFromBooks(books: number[][]): GameResult {
  const most = Math.max(...books.map((list) => list.length));
  const leaders = books.flatMap((list, seat) => (list.length === most ? [seat] : []));
  return leaders.length === 1 ? winResult(leaders[0]) : drawResult();
}

/**
 * Hands the turn to `seat`, or the next player holding cards. First, everyone with an empty hand
 * draws a card (while the deck lasts), so there is always someone to ask.
 */
function giveTurn(state: GoFishState, secret: GoFishSecret, seat: Seat): { state: GoFishState; secret: GoFishSecret } {
  const playerCount = state.handSizes.length;
  let hands = secret.hands;
  let deck = secret.deck;
  let books = state.books;
  for (let step = 0; step < playerCount; step++) {
    const refill = (seat + step) % playerCount;
    if (hands[refill].length === 0 && deck.length > 0) {
      const [card, ...rest] = deck;
      deck = rest;
      const booked = takeBooks([...hands[refill], card]);
      hands = hands.map((hand, index) => (index === refill ? booked.hand : hand));
      books = books.map((list, index) => (index === refill ? [...list, ...booked.books] : list));
    }
  }
  const sized = { ...state, books, handSizes: hands.map((hand) => hand.length), deckSize: deck.length };
  for (let step = 0; step < playerCount; step++) {
    const candidate = (seat + step) % playerCount;
    if (hands[candidate].length > 0) {
      return { state: { ...sized, turnSeat: candidate }, secret: { hands, deck } };
    }
  }
  // Nobody holds a card: every book is made.
  return { state: { ...sized, result: resultFromBooks(books) }, secret: { hands, deck } };
}

export const goFishEngine: GameEngine<GoFishState, GoFishSecret> = {
  createInitialState(startingSeat, playerCount = 2) {
    const deck = shuffle(fullDeck());
    const handSize = playerCount <= 3 ? HAND_SIZE_SMALL_TABLE : HAND_SIZE_BIG_TABLE;
    const books: number[][] = Array.from({ length: playerCount }, () => []);
    const hands = Array.from({ length: playerCount }, (_, seat) => {
      const booked = takeBooks(deck.splice(0, handSize));
      books[seat].push(...booked.books);
      return sortHand(booked.hand);
    });
    const state: GoFishState = {
      handSizes: hands.map((hand) => hand.length),
      deckSize: deck.length,
      books,
      turnSeat: startingSeat,
      lastAction: null,
      startingSeat,
      result: ongoingResult(),
    };
    return giveTurn(state, { hands, deck }, startingSeat);
  },

  applyMove(state, secret, seat, move) {
    if (state.result.status !== "ongoing") {
      return moveFailed("The game is already over.");
    }
    if (state.turnSeat !== seat) {
      return moveFailed("It's not your turn.");
    }
    const playerCount = state.handSizes.length;
    const target = readIntegerField(move, "target", 0, playerCount - 1);
    const rank = readIntegerField(move, "rank", 1, 13);
    if (target === null || rank === null) {
      return moveFailed("Pick a player and a rank to ask for.");
    }
    if (target === seat) {
      return moveFailed("Ask someone else.");
    }
    if (secret.hands[target].length === 0) {
      return moveFailed("That player has no cards. Ask someone else.");
    }
    if (!secret.hands[seat].some((card) => rankOf(card) === rank)) {
      return moveFailed("You can only ask for a rank you hold.");
    }

    const given = secret.hands[target].filter((card) => rankOf(card) === rank);
    let myHand = [...secret.hands[seat], ...given];
    let deck = secret.deck;
    let luckyDraw = false;
    if (given.length === 0 && deck.length > 0) {
      const [card, ...rest] = deck;
      deck = rest;
      myHand.push(card);
      luckyDraw = rankOf(card) === rank;
    }
    const booked = takeBooks(myHand);
    myHand = sortHand(booked.hand);
    const hands = secret.hands.map((hand, index) => {
      if (index === seat) {
        return myHand;
      }
      return index === target ? hand.filter((card) => rankOf(card) !== rank) : hand;
    });
    const books = state.books.map((list, index) => (index === seat ? [...list, ...booked.books] : list));
    const goesAgain = given.length > 0 || luckyDraw;
    const next: GoFishState = {
      ...state,
      books,
      handSizes: hands.map((hand) => hand.length),
      deckSize: deck.length,
      lastAction: { asker: seat, target, rank, got: given.length, luckyDraw, newBooks: booked.books },
    };
    const handed = giveTurn(next, { hands, deck }, goesAgain ? seat : nextSeat(seat, playerCount));
    return { ok: true, ...handed };
  },

  getPrivateView(secret, seat): GoFishPrivateView {
    return { hand: secret.hands[seat] ?? [] };
  },
};
