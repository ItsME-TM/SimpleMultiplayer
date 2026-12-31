import { isInsideGrid, ORTHOGONAL_DIRECTIONS } from "./grid";
import { randomInt } from "./random";
import { drawResult, moveFailed, ongoingResult, otherSeat, readIntegerField, winResult } from "./shared";
import type { BaseGameState, GameEngine, GameResult, Seat } from "./types";

export const COLOR_FLOOD_SIZE = 10;
export const COLOR_FLOOD_COLORS = 6;
const CELL_COUNT = COLOR_FLOOD_SIZE * COLOR_FLOOD_SIZE;

/**
 * Seat 0 starts in the top-left corner and seat 1 in the bottom-right.
 * Picking a color repaints your whole area and soaks up every touching cell of that color.
 */
export interface ColorFloodState extends BaseGameState {
  colors: number[];
  owners: (Seat | null)[];
  playerColors: [number, number];
  turnSeat: Seat;
}

export interface ColorFloodMove {
  color: number;
}

type EmptySecret = Record<string, never>;

export const COLOR_FLOOD_CORNERS: [number, number] = [0, CELL_COUNT - 1];

function neighbors(cell: number): number[] {
  const row = Math.floor(cell / COLOR_FLOOD_SIZE);
  const column = cell % COLOR_FLOOD_SIZE;
  return ORTHOGONAL_DIRECTIONS.map(([rowStep, columnStep]) => [row + rowStep, column + columnStep])
    .filter(([r, c]) => isInsideGrid(r, c, COLOR_FLOOD_SIZE, COLOR_FLOOD_SIZE))
    .map(([r, c]) => r * COLOR_FLOOD_SIZE + c);
}

/** Claims every unowned cell of `color` that connects to the seat's area. Mutates `owners`. */
function absorb(colors: number[], owners: (Seat | null)[], seat: Seat, color: number): void {
  const queue = owners.map((owner, cell) => (owner === seat ? cell : -1)).filter((cell) => cell >= 0);
  while (queue.length > 0) {
    const cell = queue.shift() as number;
    for (const neighbor of neighbors(cell)) {
      if (owners[neighbor] === null && colors[neighbor] === color) {
        owners[neighbor] = seat;
        queue.push(neighbor);
      }
    }
  }
}

export function countOwned(owners: (Seat | null)[], seat: Seat): number {
  return owners.filter((owner) => owner === seat).length;
}

/** Colors the seat may pick: anything except its own and the opponent's current color. */
export function allowedColors(playerColors: [number, number]): number[] {
  return Array.from({ length: COLOR_FLOOD_COLORS }, (_, color) => color).filter(
    (color) => color !== playerColors[0] && color !== playerColors[1],
  );
}

/**
 * Whether the seat can ever take more of the board: its area touches an unowned cell. Which colors
 * it may pick right now doesn't matter, because the opponent has to change color every turn, so a
 * color that is blocked now is free again soon. (Checking only today's allowed colors ended games
 * with most of the board still unclaimed.)
 */
function canStillGrow(state: Pick<ColorFloodState, "owners">, seat: Seat): boolean {
  return state.owners.some((owner, cell) => owner === seat && neighbors(cell).some((n) => state.owners[n] === null));
}

function compareAreas(owners: (Seat | null)[]): GameResult {
  const host = countOwned(owners, 0);
  const guest = countOwned(owners, 1);
  if (host === guest) {
    return drawResult();
  }
  return winResult(host > guest ? 0 : 1);
}

export const colorFloodEngine: GameEngine<ColorFloodState, EmptySecret> = {
  createInitialState(startingSeat) {
    const colors = Array.from({ length: CELL_COUNT }, () => randomInt(COLOR_FLOOD_COLORS));
    const [hostCorner, guestCorner] = COLOR_FLOOD_CORNERS;
    if (colors[hostCorner] === colors[guestCorner]) {
      colors[guestCorner] = (colors[guestCorner] + 1) % COLOR_FLOOD_COLORS;
    }
    const owners = Array<Seat | null>(CELL_COUNT).fill(null);
    owners[hostCorner] = 0;
    owners[guestCorner] = 1;
    absorb(colors, owners, 0, colors[hostCorner]);
    absorb(colors, owners, 1, colors[guestCorner]);
    return {
      state: {
        colors,
        owners,
        playerColors: [colors[hostCorner], colors[guestCorner]],
        turnSeat: startingSeat,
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
    const color = readIntegerField(move, "color", 0, COLOR_FLOOD_COLORS - 1);
    if (color === null || !allowedColors(state.playerColors).includes(color)) {
      return moveFailed("Pick a color that neither player has right now.");
    }

    const owners = [...state.owners];
    const colors = state.colors.map((cellColor, cell) => (owners[cell] === seat ? color : cellColor));
    absorb(colors, owners, seat, color);
    const playerColors: [number, number] = [...state.playerColors];
    playerColors[seat] = color;
    const next = { ...state, colors, owners, playerColors, turnSeat: otherSeat(seat) };

    if (countOwned(owners, seat) * 2 > CELL_COUNT) {
      return { ok: true, secret, state: { ...next, result: winResult(seat) } };
    }
    const boardIsClaimed = owners.every((owner) => owner !== null);
    if (boardIsClaimed || (!canStillGrow(next, 0) && !canStillGrow(next, 1))) {
      return { ok: true, secret, state: { ...next, result: compareAreas(owners) } };
    }
    return { ok: true, secret, state: next };
  },
};
