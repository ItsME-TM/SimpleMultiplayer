import { isInsideGrid, KING_DIRECTIONS } from "./grid";
import { drawResult, moveFailed, ongoingResult, otherSeat, readIntegerField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

export const CORNER_RACE_SIZE = 8;
/** Camps are corner triangles: 4 + 3 + 2 + 1 = 10 cells. */
const CAMP_DEPTH = 4;
const MOVE_LIMIT = 300;

export type CornerRaceCell = Seat | null;

/** Seat 0 starts bottom-right and races to the top-left; seat 1 does the opposite. */
export interface CornerRaceState extends BaseGameState {
  board: CornerRaceCell[];
  turnSeat: Seat;
  lastMove: { from: number; to: number } | null;
  moveCount: number;
}

export interface CornerRaceMove {
  from: number;
  to: number;
}

type EmptySecret = Record<string, never>;

function isInTopLeftCamp(cell: number): boolean {
  return Math.floor(cell / CORNER_RACE_SIZE) + (cell % CORNER_RACE_SIZE) < CAMP_DEPTH;
}

function isInBottomRightCamp(cell: number): boolean {
  const last = CORNER_RACE_SIZE - 1;
  return last - Math.floor(cell / CORNER_RACE_SIZE) + (last - (cell % CORNER_RACE_SIZE)) < CAMP_DEPTH;
}

export function isHomeCamp(seat: Seat, cell: number): boolean {
  return seat === 0 ? isInBottomRightCamp(cell) : isInTopLeftCamp(cell);
}

export function isTargetCamp(seat: Seat, cell: number): boolean {
  return isHomeCamp(otherSeat(seat), cell);
}

function cellAt(row: number, column: number): number | null {
  return isInsideGrid(row, column, CORNER_RACE_SIZE, CORNER_RACE_SIZE) ? row * CORNER_RACE_SIZE + column : null;
}

/** One step to any empty neighbour, or any chain of hops over single pieces. */
export function cornerRaceDestinations(board: CornerRaceCell[], from: number): number[] {
  if (board[from] === null) {
    return [];
  }
  const destinations = new Set<number>();
  const row = Math.floor(from / CORNER_RACE_SIZE);
  const column = from % CORNER_RACE_SIZE;
  for (const [rowStep, columnStep] of KING_DIRECTIONS) {
    const step = cellAt(row + rowStep, column + columnStep);
    if (step !== null && board[step] === null) {
      destinations.add(step);
    }
  }

  const visited = new Set<number>([from]);
  const queue = [from];
  while (queue.length > 0) {
    const current = queue.shift() as number;
    const r = Math.floor(current / CORNER_RACE_SIZE);
    const c = current % CORNER_RACE_SIZE;
    for (const [rowStep, columnStep] of KING_DIRECTIONS) {
      const over = cellAt(r + rowStep, c + columnStep);
      const landing = cellAt(r + rowStep * 2, c + columnStep * 2);
      // The moving piece has left `from`, so it is empty for later hops.
      const overIsPiece = over !== null && over !== from && board[over] !== null;
      const landingIsFree = landing !== null && (landing === from || board[landing] === null);
      if (overIsPiece && landingIsFree && !visited.has(landing)) {
        visited.add(landing);
        destinations.add(landing);
        queue.push(landing);
      }
    }
  }
  destinations.delete(from);
  return [...destinations];
}

function hasAnyMove(board: CornerRaceCell[], seat: Seat): boolean {
  return board.some((cell, index) => cell === seat && cornerRaceDestinations(board, index).length > 0);
}

/** Wins when the target camp is full and at least one piece in it is yours (stops camping to block). */
function hasFilledTarget(board: CornerRaceCell[], seat: Seat): boolean {
  const targetCells = board.map((_, index) => index).filter((index) => isTargetCamp(seat, index));
  return targetCells.every((index) => board[index] !== null) && targetCells.some((index) => board[index] === seat);
}

export const cornerRaceEngine: GameEngine<CornerRaceState, EmptySecret> = {
  createInitialState(startingSeat) {
    const board: CornerRaceCell[] = Array.from({ length: CORNER_RACE_SIZE * CORNER_RACE_SIZE }, (_, cell) => {
      if (isHomeCamp(0, cell)) {
        return 0;
      }
      if (isHomeCamp(1, cell)) {
        return 1;
      }
      return null;
    });
    return {
      state: { board, turnSeat: startingSeat, startingSeat, lastMove: null, moveCount: 0, result: ongoingResult() },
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
    const lastCell = CORNER_RACE_SIZE * CORNER_RACE_SIZE - 1;
    const from = readIntegerField(move, "from", 0, lastCell);
    const to = readIntegerField(move, "to", 0, lastCell);
    if (from === null || to === null || state.board[from] !== seat) {
      return moveFailed("Move one of your own pieces.");
    }
    if (!cornerRaceDestinations(state.board, from).includes(to)) {
      return moveFailed("That piece can't reach there.");
    }

    const board = [...state.board];
    board[from] = null;
    board[to] = seat;
    const moveCount = state.moveCount + 1;
    const opponent = otherSeat(seat);
    const next = { ...state, board, lastMove: { from, to }, moveCount };

    if (hasFilledTarget(board, seat)) {
      return { ok: true, secret, state: { ...next, result: winResult(seat) } };
    }
    if (moveCount >= MOVE_LIMIT) {
      return { ok: true, secret, state: { ...next, result: drawResult() } };
    }
    // A boxed-in player skips their turn.
    return { ok: true, secret, state: { ...next, turnSeat: hasAnyMove(board, opponent) ? opponent : seat } };
  },
};
