import { isInsideGrid, KING_DIRECTIONS } from "./grid";
import { shuffle } from "./random";
import { moveFailed, ongoingResult, otherSeat, readIntegerField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

export const GEM_HUNT_SIZE = 8;
export const GEM_COUNT = 11;
/** More than half the gems wins outright. */
export const GEMS_TO_WIN = Math.floor(GEM_COUNT / 2) + 1;

/**
 * What a dug cell shows: a number of neighbouring gems, or a gem found by a seat.
 * null = not dug yet.
 */
export type GemHuntCell = { kind: "dirt"; nearby: number } | { kind: "gem"; foundBy: Seat } | null;

export interface GemHuntState extends BaseGameState {
  cells: GemHuntCell[];
  gemsFound: [number, number];
  turnSeat: Seat;
  lastDig: number | null;
}

/** Gem locations stay on the server so nobody can peek. */
export interface GemHuntSecret {
  gems: number[];
}

export interface GemHuntMove {
  cell: number;
}

function neighbors(cell: number): number[] {
  const row = Math.floor(cell / GEM_HUNT_SIZE);
  const column = cell % GEM_HUNT_SIZE;
  return KING_DIRECTIONS.map(([rowStep, columnStep]) => [row + rowStep, column + columnStep])
    .filter(([r, c]) => isInsideGrid(r, c, GEM_HUNT_SIZE, GEM_HUNT_SIZE))
    .map(([r, c]) => r * GEM_HUNT_SIZE + c);
}

/** Digs a cell with no nearby gems and keeps opening its neighbours, like clearing empty ground. */
function digArea(cells: GemHuntCell[], gems: Set<number>, start: number): void {
  const queue = [start];
  while (queue.length > 0) {
    const cell = queue.shift() as number;
    if (cells[cell] !== null || gems.has(cell)) {
      continue;
    }
    const nearby = neighbors(cell).filter((neighbor) => gems.has(neighbor)).length;
    cells[cell] = { kind: "dirt", nearby };
    if (nearby === 0) {
      queue.push(...neighbors(cell));
    }
  }
}

export const gemHuntEngine: GameEngine<GemHuntState, GemHuntSecret> = {
  createInitialState(startingSeat) {
    const allCells = Array.from({ length: GEM_HUNT_SIZE * GEM_HUNT_SIZE }, (_, cell) => cell);
    return {
      state: {
        cells: Array<GemHuntCell>(GEM_HUNT_SIZE * GEM_HUNT_SIZE).fill(null),
        gemsFound: [0, 0],
        turnSeat: startingSeat,
        startingSeat,
        lastDig: null,
        result: ongoingResult(),
      },
      secret: { gems: shuffle(allCells).slice(0, GEM_COUNT) },
    };
  },

  applyMove(state, secret, seat, move) {
    if (state.result.status !== "ongoing") {
      return moveFailed("The game is already over.");
    }
    if (state.turnSeat !== seat) {
      return moveFailed("It's not your turn.");
    }
    const cell = readIntegerField(move, "cell", 0, GEM_HUNT_SIZE * GEM_HUNT_SIZE - 1);
    if (cell === null) {
      return moveFailed("Invalid square.");
    }
    if (state.cells[cell] !== null) {
      return moveFailed("That square is already dug.");
    }

    const cells = [...state.cells];
    const gems = new Set(secret.gems);
    if (gems.has(cell)) {
      cells[cell] = { kind: "gem", foundBy: seat };
      const gemsFound: [number, number] = [...state.gemsFound];
      gemsFound[seat] += 1;
      const next = { ...state, cells, gemsFound, lastDig: cell };
      if (gemsFound[seat] >= GEMS_TO_WIN) {
        return { ok: true, secret, state: { ...next, result: winResult(seat) } };
      }
      // Finding a gem earns another dig.
      return { ok: true, secret, state: next };
    }

    digArea(cells, gems, cell);
    return { ok: true, secret, state: { ...state, cells, lastDig: cell, turnSeat: otherSeat(seat) } };
  },
};
