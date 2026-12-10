import { drawResult, moveFailed, ongoingResult, otherSeat, readIntegerField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export type UltimateCell = Seat | null;
/** A small board is won by a seat, drawn ("draw"), or still open (null). */
export type MiniBoardOutcome = Seat | "draw" | null;

/** cells[board * 9 + cell]: board and cell both count 0-8 left to right, top to bottom. */
export interface UltimateTicTacToeState extends BaseGameState {
  cells: UltimateCell[];
  miniOutcomes: MiniBoardOutcome[];
  /** The small board the next move must go in, or null for any open board. */
  activeBoard: number | null;
  turnSeat: Seat;
  lastMove: number | null;
  winningBoards: number[];
}

export interface UltimateTicTacToeMove {
  board: number;
  cell: number;
}

type EmptySecret = Record<string, never>;

function findLine(marks: (Seat | "draw" | null)[], seat: Seat): number[] | null {
  return LINES.find((line) => line.every((index) => marks[index] === seat)) ?? null;
}

export const ultimateTicTacToeEngine: GameEngine<UltimateTicTacToeState, EmptySecret> = {
  createInitialState(startingSeat) {
    return {
      state: {
        cells: Array<UltimateCell>(81).fill(null),
        miniOutcomes: Array<MiniBoardOutcome>(9).fill(null),
        activeBoard: null,
        turnSeat: startingSeat,
        startingSeat,
        lastMove: null,
        winningBoards: [],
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
    const board = readIntegerField(move, "board", 0, 8);
    const cell = readIntegerField(move, "cell", 0, 8);
    if (board === null || cell === null) {
      return moveFailed("Invalid square.");
    }
    if (state.miniOutcomes[board] !== null) {
      return moveFailed("That small board is finished.");
    }
    if (state.activeBoard !== null && state.activeBoard !== board) {
      return moveFailed("You must play in the highlighted board.");
    }
    const index = board * 9 + cell;
    if (state.cells[index] !== null) {
      return moveFailed("That square is taken.");
    }

    const cells = [...state.cells];
    cells[index] = seat;
    const miniOutcomes = [...state.miniOutcomes];
    const miniCells = cells.slice(board * 9, board * 9 + 9);
    if (findLine(miniCells, seat)) {
      miniOutcomes[board] = seat;
    } else if (miniCells.every((mark) => mark !== null)) {
      miniOutcomes[board] = "draw";
    }

    const activeBoard = miniOutcomes[cell] === null ? cell : null;
    const base = { ...state, cells, miniOutcomes, activeBoard, lastMove: index };

    const winningBoards = findLine(miniOutcomes, seat);
    if (winningBoards) {
      return { ok: true, secret, state: { ...base, winningBoards, activeBoard: null, result: winResult(seat) } };
    }
    if (miniOutcomes.every((outcome) => outcome !== null)) {
      return { ok: true, secret, state: { ...base, result: drawResult() } };
    }
    return { ok: true, secret, state: { ...base, turnSeat: otherSeat(seat) } };
  },
};
