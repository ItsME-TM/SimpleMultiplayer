import { moveFailed, ongoingResult, otherSeat, readIntegerField, readStringField, resultFromScores } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

/** The board is BOX_ROWS x BOX_COLUMNS boxes, so (BOX_ROWS + 1) x (BOX_COLUMNS + 1) dots. */
export const DOTS_BOX_ROWS = 4;
export const DOTS_BOX_COLUMNS = 4;

/** Horizontal lines: (BOX_ROWS + 1) rows of BOX_COLUMNS lines. index = row * BOX_COLUMNS + column. */
export const HORIZONTAL_LINE_COUNT = (DOTS_BOX_ROWS + 1) * DOTS_BOX_COLUMNS;
/** Vertical lines: BOX_ROWS rows of (BOX_COLUMNS + 1) lines. index = row * (BOX_COLUMNS + 1) + column. */
export const VERTICAL_LINE_COUNT = DOTS_BOX_ROWS * (DOTS_BOX_COLUMNS + 1);

export type LineOrientation = "h" | "v";
export type DotsCell = Seat | null;

export interface DotsAndBoxesState extends BaseGameState {
  /** Who drew each line (null = not drawn yet). */
  horizontalLines: DotsCell[];
  verticalLines: DotsCell[];
  /** Who claimed each box. index = row * BOX_COLUMNS + column. */
  boxes: DotsCell[];
  scores: [number, number];
  turnSeat: Seat;
  lastLine: { orientation: LineOrientation; index: number } | null;
}

export interface DotsAndBoxesMove {
  orientation: LineOrientation;
  index: number;
}

type EmptySecret = Record<string, never>;

export function horizontalLineIndex(row: number, column: number): number {
  return row * DOTS_BOX_COLUMNS + column;
}

export function verticalLineIndex(row: number, column: number): number {
  return row * (DOTS_BOX_COLUMNS + 1) + column;
}

export function boxIndex(row: number, column: number): number {
  return row * DOTS_BOX_COLUMNS + column;
}

function isBoxClosed(state: Pick<DotsAndBoxesState, "horizontalLines" | "verticalLines">, row: number, column: number) {
  return (
    state.horizontalLines[horizontalLineIndex(row, column)] !== null &&
    state.horizontalLines[horizontalLineIndex(row + 1, column)] !== null &&
    state.verticalLines[verticalLineIndex(row, column)] !== null &&
    state.verticalLines[verticalLineIndex(row, column + 1)] !== null
  );
}

/** The (row, column) of the one or two boxes a line borders. */
function boxesNextToLine(orientation: LineOrientation, index: number): [number, number][] {
  const neighbours: [number, number][] = [];
  if (orientation === "h") {
    const row = Math.floor(index / DOTS_BOX_COLUMNS);
    const column = index % DOTS_BOX_COLUMNS;
    if (row > 0) neighbours.push([row - 1, column]);
    if (row < DOTS_BOX_ROWS) neighbours.push([row, column]);
  } else {
    const row = Math.floor(index / (DOTS_BOX_COLUMNS + 1));
    const column = index % (DOTS_BOX_COLUMNS + 1);
    if (column > 0) neighbours.push([row, column - 1]);
    if (column < DOTS_BOX_COLUMNS) neighbours.push([row, column]);
  }
  return neighbours;
}

export const dotsAndBoxesEngine: GameEngine<DotsAndBoxesState, EmptySecret> = {
  createInitialState(startingSeat) {
    return {
      state: {
        horizontalLines: Array<DotsCell>(HORIZONTAL_LINE_COUNT).fill(null),
        verticalLines: Array<DotsCell>(VERTICAL_LINE_COUNT).fill(null),
        boxes: Array<DotsCell>(DOTS_BOX_ROWS * DOTS_BOX_COLUMNS).fill(null),
        scores: [0, 0],
        turnSeat: startingSeat,
        lastLine: null,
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

    const orientation = readStringField(move, "orientation");
    if (orientation !== "h" && orientation !== "v") {
      return moveFailed("Invalid line.");
    }
    const lineCount = orientation === "h" ? HORIZONTAL_LINE_COUNT : VERTICAL_LINE_COUNT;
    const index = readIntegerField(move, "index", 0, lineCount - 1);
    if (index === null) {
      return moveFailed("Invalid line.");
    }

    const lines = orientation === "h" ? state.horizontalLines : state.verticalLines;
    if (lines[index] !== null) {
      return moveFailed("That line is already drawn.");
    }

    const updatedLines = [...lines];
    updatedLines[index] = seat;
    const horizontalLines = orientation === "h" ? updatedLines : state.horizontalLines;
    const verticalLines = orientation === "v" ? updatedLines : state.verticalLines;

    // Claim every box this line closed.
    const boxes = [...state.boxes];
    const scores: [number, number] = [...state.scores];
    let closedABox = false;
    for (const [row, column] of boxesNextToLine(orientation, index)) {
      if (boxes[boxIndex(row, column)] === null && isBoxClosed({ horizontalLines, verticalLines }, row, column)) {
        boxes[boxIndex(row, column)] = seat;
        scores[seat] += 1;
        closedABox = true;
      }
    }

    const allBoxesClaimed = boxes.every((box) => box !== null);
    const nextState: DotsAndBoxesState = {
      ...state,
      horizontalLines,
      verticalLines,
      boxes,
      scores,
      lastLine: { orientation, index },
      // Closing a box earns another turn.
      turnSeat: closedABox ? seat : otherSeat(seat),
      result: allBoxesClaimed ? resultFromScores(scores) : state.result,
    };

    return { ok: true, secret, state: nextState };
  },
};
