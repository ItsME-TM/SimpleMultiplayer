import { moveFailed, ongoingResult, readIntegerField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

export const BOMB_TARGET = 21;
export const BOMB_MAX_ADD = 3;

export interface BombLastAction {
  seat: Seat;
  added: number;
  /** The count after adding (BOMB_TARGET or more means the bomb went off). */
  reached: number;
  exploded: boolean;
}

/**
 * Players take turns adding 1 to 3 to a shared count. Whoever makes it reach 21 is knocked
 * out and the count starts again from 0. The last player standing wins.
 */
export interface BombCountState extends BaseGameState {
  count: number;
  /** false once a seat has been knocked out. */
  alive: boolean[];
  turnSeat: Seat;
  lastAction: BombLastAction | null;
}

export interface BombCountMove {
  add: number;
}

type EmptySecret = Record<string, never>;

function nextAliveSeat(alive: boolean[], seat: Seat): Seat {
  for (let step = 1; step <= alive.length; step++) {
    const candidate = (seat + step) % alive.length;
    if (alive[candidate]) {
      return candidate;
    }
  }
  return seat;
}

export const bombCountEngine: GameEngine<BombCountState, EmptySecret> = {
  createInitialState(startingSeat, playerCount = 3) {
    return {
      state: {
        count: 0,
        alive: Array.from({ length: playerCount }, () => true),
        turnSeat: startingSeat,
        lastAction: null,
        startingSeat,
        result: ongoingResult(),
      },
      secret: {},
    };
  },

  applyMove(state, secret, seat, move) {
    if (state.result.status !== "ongoing") {
      return moveFailed("The game is already over.");
    }
    if (state.turnSeat !== seat) {
      return moveFailed("It's not your turn.");
    }
    const add = readIntegerField(move, "add", 1, BOMB_MAX_ADD);
    if (add === null) {
      return moveFailed(`Add 1 to ${BOMB_MAX_ADD}.`);
    }

    const reached = state.count + add;
    if (reached < BOMB_TARGET) {
      return {
        ok: true,
        secret,
        state: {
          ...state,
          count: reached,
          turnSeat: nextAliveSeat(state.alive, seat),
          lastAction: { seat, added: add, reached, exploded: false },
        },
      };
    }

    // Boom: this seat is out and the count restarts with the next player.
    const alive = [...state.alive];
    alive[seat] = false;
    const lastAction = { seat, added: add, reached, exploded: true };
    const survivors = alive.flatMap((isAlive, index) => (isAlive ? [index] : []));
    if (survivors.length === 1) {
      return {
        ok: true,
        secret,
        state: { ...state, alive, count: 0, lastAction, turnSeat: survivors[0], result: winResult(survivors[0]) },
      };
    }
    return { ok: true, secret, state: { ...state, alive, count: 0, lastAction, turnSeat: nextAliveSeat(alive, seat) } };
  },
};
