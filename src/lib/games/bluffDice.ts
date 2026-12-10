import { rollDie } from "./random";
import { moveFailed, ongoingResult, otherSeat, readIntegerField, readStringField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

/**
 * Bluff Dice: each player rolls a hidden cup of dice, then players take turns raising a bid
 * about how many dice on the whole table show one face. Instead of raising, you can call the
 * last bid a bluff. Whoever is wrong loses a die. Lose all your dice and you lose the game.
 */

export const BLUFF_START_DICE = 5;
export const BLUFF_FACES = [1, 2, 3, 4, 5, 6] as const;

export interface BluffBid {
  quantity: number;
  face: number;
}

export interface BluffReveal {
  dice: [number[], number[]];
  bid: BluffBid;
  bidderSeat: Seat;
  callerSeat: Seat;
  /** How many dice on the table showed the bid's face. */
  count: number;
  loserSeat: Seat;
}

export interface BluffDiceState extends BaseGameState {
  diceCounts: [number, number];
  bid: BluffBid | null;
  bidderSeat: Seat | null;
  turnSeat: Seat;
  round: number;
  /** The showdown that ended the previous round, so both players can see what happened. */
  lastReveal: BluffReveal | null;
}

export interface BluffDiceSecret {
  dice: [number[], number[]];
}

export interface BluffDicePrivateView {
  myDice: number[];
}

export type BluffDiceMove = { action: "bid"; quantity: number; face: number } | { action: "call" };

function rollCup(count: number): number[] {
  return Array.from({ length: count }, rollDie).sort((a, b) => a - b);
}

function rollBoth(diceCounts: [number, number]): [number[], number[]] {
  return [rollCup(diceCounts[0]), rollCup(diceCounts[1])];
}

/** True when `next` is a legal raise over `current`: more dice, or the same number of a higher face. */
export function isHigherBid(next: BluffBid, current: BluffBid | null): boolean {
  if (!current) {
    return true;
  }
  return next.quantity > current.quantity || (next.quantity === current.quantity && next.face > current.face);
}

/** The smallest legal raise over the current bid, or null if no raise is possible. */
export function minimumBid(current: BluffBid | null, totalDice: number): BluffBid | null {
  if (!current) {
    return { quantity: 1, face: 1 };
  }
  if (current.face < 6) {
    return { quantity: current.quantity, face: current.face + 1 };
  }
  if (current.quantity < totalDice) {
    return { quantity: current.quantity + 1, face: 1 };
  }
  return null;
}

export const bluffDiceEngine: GameEngine<BluffDiceState, BluffDiceSecret> = {
  createInitialState(startingSeat) {
    const diceCounts: [number, number] = [BLUFF_START_DICE, BLUFF_START_DICE];
    return {
      state: {
        diceCounts,
        bid: null,
        bidderSeat: null,
        turnSeat: startingSeat,
        startingSeat,
        round: 1,
        lastReveal: null,
        result: ongoingResult(),
      },
      secret: { dice: rollBoth(diceCounts) },
    };
  },

  applyMove(state, secret, seat, move) {
    if (state.result.status !== "ongoing") {
      return moveFailed("The game is already over.");
    }
    if (state.turnSeat !== seat) {
      return moveFailed("It's not your turn.");
    }

    const totalDice = state.diceCounts[0] + state.diceCounts[1];
    const action = readStringField(move, "action");

    if (action === "bid") {
      const quantity = readIntegerField(move, "quantity", 1, totalDice);
      const face = readIntegerField(move, "face", 1, 6);
      if (quantity === null || face === null) {
        return moveFailed(`Bid between 1 and ${totalDice} dice, on a face from 1 to 6.`);
      }
      const bid: BluffBid = { quantity, face };
      if (!isHigherBid(bid, state.bid)) {
        return moveFailed("Raise the bid: more dice, or the same number of a higher face.");
      }
      return {
        ok: true,
        secret,
        state: { ...state, bid, bidderSeat: seat, turnSeat: otherSeat(seat) },
      };
    }

    if (action === "call") {
      if (!state.bid || state.bidderSeat === null) {
        return moveFailed("There is no bid to call yet.");
      }
      const bid = state.bid;
      const count = secret.dice[0].concat(secret.dice[1]).filter((die) => die === bid.face).length;
      const bidWasTrue = count >= bid.quantity;
      const loserSeat = bidWasTrue ? seat : state.bidderSeat;
      const diceCounts: [number, number] = [...state.diceCounts];
      diceCounts[loserSeat] -= 1;

      const lastReveal: BluffReveal = {
        dice: secret.dice,
        bid,
        bidderSeat: state.bidderSeat,
        callerSeat: seat,
        count,
        loserSeat,
      };
      const isGameOver = diceCounts[loserSeat] === 0;

      return {
        ok: true,
        secret: { dice: isGameOver ? secret.dice : rollBoth(diceCounts) },
        state: {
          ...state,
          diceCounts,
          bid: null,
          bidderSeat: null,
          // The player who lost the die opens the next round.
          turnSeat: loserSeat,
          round: isGameOver ? state.round : state.round + 1,
          lastReveal,
          result: isGameOver ? winResult(otherSeat(loserSeat)) : ongoingResult(),
        },
      };
    }

    return moveFailed("Make a bid or call bluff.");
  },

  getPrivateView(secret, seat): BluffDicePrivateView {
    return { myDice: secret.dice[seat] };
  },
};
