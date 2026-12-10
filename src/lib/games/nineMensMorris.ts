import { drawResult, moveFailed, ongoingResult, otherSeat, readIntegerField, readStringField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

export const MILL_PIECES_PER_PLAYER = 9;
const POINT_COUNT = 24;
/** Moves in a row without a capture before the game is a draw. */
const QUIET_MOVE_LIMIT = 60;

/** Point positions on a 7x7 grid as [x, y], used to draw the board. */
export const MILL_POINTS: [number, number][] = [
  [0, 0], [3, 0], [6, 0],
  [1, 1], [3, 1], [5, 1],
  [2, 2], [3, 2], [4, 2],
  [0, 3], [1, 3], [2, 3], [4, 3], [5, 3], [6, 3],
  [2, 4], [3, 4], [4, 4],
  [1, 5], [3, 5], [5, 5],
  [0, 6], [3, 6], [6, 6],
];

/** Every straight line of three points. Three of your pieces on one is a mill. */
export const MILL_LINES: number[][] = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11], [12, 13, 14], [15, 16, 17], [18, 19, 20], [21, 22, 23],
  [0, 9, 21], [3, 10, 18], [6, 11, 15], [1, 4, 7], [16, 19, 22], [8, 12, 17], [5, 13, 20], [2, 14, 23],
];

const ADJACENT: number[][] = (() => {
  const adjacent: number[][] = Array.from({ length: POINT_COUNT }, () => []);
  for (const [a, b, c] of MILL_LINES) {
    adjacent[a].push(b);
    adjacent[b].push(a, c);
    adjacent[c].push(b);
  }
  return adjacent;
})();

export type MillPoint = Seat | null;

export interface NineMensMorrisState extends BaseGameState {
  points: MillPoint[];
  turnSeat: Seat;
  /** Pieces each player still has to place. */
  inHand: [number, number];
  /** True when the player to move just made a mill and must remove an enemy piece. */
  mustRemove: boolean;
  lastMove: { from: number | null; to: number } | null;
  quietMoves: number;
}

export type NineMensMorrisMove =
  | { action: "place"; point: number }
  | { action: "move"; from: number; to: number }
  | { action: "remove"; point: number };

type EmptySecret = Record<string, never>;

function countOnBoard(points: MillPoint[], seat: Seat): number {
  return points.filter((point) => point === seat).length;
}

function isInMill(points: MillPoint[], point: number): boolean {
  const seat = points[point];
  if (seat === null) {
    return false;
  }
  return MILL_LINES.some((line) => line.includes(point) && line.every((index) => points[index] === seat));
}

/** A player with exactly 3 pieces left (and none in hand) may fly to any empty point. */
export function canFly(state: NineMensMorrisState, seat: Seat): boolean {
  return state.inHand[seat] === 0 && countOnBoard(state.points, seat) === 3;
}

export function legalDestinations(state: NineMensMorrisState, seat: Seat, from: number): number[] {
  if (state.points[from] !== seat) {
    return [];
  }
  const candidates = canFly(state, seat) ? Array.from({ length: POINT_COUNT }, (_, index) => index) : ADJACENT[from];
  return candidates.filter((point) => state.points[point] === null);
}

export function removablePoints(points: MillPoint[], victim: Seat): number[] {
  const owned = points.map((point, index) => (point === victim ? index : -1)).filter((index) => index >= 0);
  const outsideMills = owned.filter((point) => !isInMill(points, point));
  return outsideMills.length > 0 ? outsideMills : owned;
}

function hasAnyMove(state: NineMensMorrisState, seat: Seat): boolean {
  if (state.inHand[seat] > 0) {
    return state.points.some((point) => point === null);
  }
  return state.points.some((_, from) => legalDestinations(state, seat, from).length > 0);
}

function hasLost(state: NineMensMorrisState, seat: Seat): boolean {
  if (state.inHand[seat] === 0 && countOnBoard(state.points, seat) < 3) {
    return true;
  }
  return !hasAnyMove(state, seat);
}

/** Ends the mover's turn: hands over to the opponent, or ends the game. */
function passTurn(state: NineMensMorrisState, seat: Seat): NineMensMorrisState {
  const opponent = otherSeat(seat);
  const next = { ...state, turnSeat: opponent, mustRemove: false };
  if (hasLost(next, opponent)) {
    return { ...next, result: winResult(seat) };
  }
  if (next.quietMoves >= QUIET_MOVE_LIMIT) {
    return { ...next, result: drawResult() };
  }
  return next;
}

export const nineMensMorrisEngine: GameEngine<NineMensMorrisState, EmptySecret> = {
  createInitialState(startingSeat) {
    return {
      state: {
        points: Array<MillPoint>(POINT_COUNT).fill(null),
        turnSeat: startingSeat,
        startingSeat,
        inHand: [MILL_PIECES_PER_PLAYER, MILL_PIECES_PER_PLAYER],
        mustRemove: false,
        lastMove: null,
        quietMoves: 0,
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
    const action = readStringField(move, "action");
    const lastPoint = POINT_COUNT - 1;

    if (state.mustRemove) {
      const point = readIntegerField(move, "point", 0, lastPoint);
      if (action !== "remove" || point === null) {
        return moveFailed("You made a mill: remove one of your opponent's pieces.");
      }
      const opponent = otherSeat(seat);
      if (!removablePoints(state.points, opponent).includes(point)) {
        return moveFailed("You can't remove that piece (it's protected by a mill).");
      }
      const points = [...state.points];
      points[point] = null;
      return { ok: true, secret, state: passTurn({ ...state, points, quietMoves: 0 }, seat) };
    }

    let points = state.points;
    let to: number;
    let from: number | null = null;
    const inHand: [number, number] = [...state.inHand];

    if (state.inHand[seat] > 0) {
      const point = readIntegerField(move, "point", 0, lastPoint);
      if (action !== "place" || point === null) {
        return moveFailed("Place one of your pieces on an empty point.");
      }
      if (state.points[point] !== null) {
        return moveFailed("That point is taken.");
      }
      points = [...state.points];
      points[point] = seat;
      inHand[seat] -= 1;
      to = point;
    } else {
      const moveFrom = readIntegerField(move, "from", 0, lastPoint);
      const moveTo = readIntegerField(move, "to", 0, lastPoint);
      if (action !== "move" || moveFrom === null || moveTo === null) {
        return moveFailed("Move one of your pieces.");
      }
      if (!legalDestinations(state, seat, moveFrom).includes(moveTo)) {
        return moveFailed("That piece can't move there.");
      }
      points = [...state.points];
      points[moveFrom] = null;
      points[moveTo] = seat;
      from = moveFrom;
      to = moveTo;
    }

    const next: NineMensMorrisState = {
      ...state,
      points,
      inHand,
      lastMove: { from, to },
      quietMoves: state.quietMoves + 1,
    };
    if (isInMill(points, to)) {
      return { ok: true, secret, state: { ...next, mustRemove: true } };
    }
    return { ok: true, secret, state: passTurn(next, seat) };
  },
};
