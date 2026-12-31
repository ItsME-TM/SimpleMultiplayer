import { drawResult, moveFailed, ongoingResult, otherSeat, readIntegerField, readStringField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

/**
 * Chess with the full rules: castling, en passant, promotion, check, checkmate, stalemate,
 * and draws by the 50-move rule, threefold repetition or too little material to mate.
 *
 * The board is a flat array: index = row * 8 + column, row 0 is Black's back rank (rank 8).
 * A piece is a two-letter code: colour ("w" / "b") + kind ("K", "Q", "R", "B", "N", "P").
 * The starting seat plays White; colours swap on every rematch because the starting seat moves round.
 */
export const CHESS_SIZE = 8;
const CELL_COUNT = CHESS_SIZE * CHESS_SIZE;
/** Half-moves without a capture or pawn move before the game is drawn (the 50-move rule). */
const HALFMOVE_LIMIT = 100;
const REPETITION_LIMIT = 3;

export type ChessColor = "w" | "b";
export type ChessKind = "K" | "Q" | "R" | "B" | "N" | "P";
export type ChessPiece = `${ChessColor}${ChessKind}`;
export type PromotionKind = "Q" | "R" | "B" | "N";
export const PROMOTION_KINDS: PromotionKind[] = ["Q", "R", "B", "N"];

export type ChessEndReason = "checkmate" | "stalemate" | "fifty-moves" | "repetition" | "material";

export interface ChessCastling {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

export interface ChessState extends BaseGameState {
  board: (ChessPiece | null)[];
  turnSeat: Seat;
  whiteSeat: Seat;
  castling: ChessCastling;
  /** Square a pawn may capture onto en passant this move, or null. */
  enPassant: number | null;
  halfmoveClock: number;
  lastMove: { from: number; to: number } | null;
  /** True when the player to move is in check. */
  inCheck: boolean;
  /** Pieces each colour has taken, for the board's captured rows. */
  captured: { w: ChessPiece[]; b: ChessPiece[] };
  /** How often each position has been seen, for threefold repetition. */
  positionCounts: Record<string, number>;
  endReason: ChessEndReason | null;
}

export interface ChessMove {
  from: number;
  to: number;
  promotion?: PromotionKind;
}

type EmptySecret = Record<string, never>;

const KNIGHT_STEPS = [
  [-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1],
];
const KING_STEPS = [
  [-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1],
];
const ROOK_DIRECTIONS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const BISHOP_DIRECTIONS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const BACK_RANK: ChessKind[] = ["R", "N", "B", "Q", "K", "B", "N", "R"];

function rowOf(cell: number): number {
  return Math.floor(cell / CHESS_SIZE);
}

function columnOf(cell: number): number {
  return cell % CHESS_SIZE;
}

function cellAt(row: number, column: number): number | null {
  if (row < 0 || row >= CHESS_SIZE || column < 0 || column >= CHESS_SIZE) {
    return null;
  }
  return row * CHESS_SIZE + column;
}

export function colorOfPiece(piece: ChessPiece): ChessColor {
  return piece[0] as ChessColor;
}

export function kindOfPiece(piece: ChessPiece): ChessKind {
  return piece[1] as ChessKind;
}

export function colorOfSeat(state: Pick<ChessState, "whiteSeat">, seat: Seat): ChessColor {
  return seat === state.whiteSeat ? "w" : "b";
}

function opposite(color: ChessColor): ChessColor {
  return color === "w" ? "b" : "w";
}

/** True when any piece of `by` attacks `cell`. */
function isAttacked(board: (ChessPiece | null)[], cell: number, by: ChessColor): boolean {
  const row = rowOf(cell);
  const column = columnOf(cell);

  // Pawns attack diagonally forward: White moves up (towards row 0), so it attacks from the row below.
  const pawnRow = by === "w" ? row + 1 : row - 1;
  for (const dc of [-1, 1]) {
    const from = cellAt(pawnRow, column + dc);
    if (from !== null && board[from] === `${by}P`) {
      return true;
    }
  }
  for (const [dr, dc] of KNIGHT_STEPS) {
    const from = cellAt(row + dr, column + dc);
    if (from !== null && board[from] === `${by}N`) {
      return true;
    }
  }
  for (const [dr, dc] of KING_STEPS) {
    const from = cellAt(row + dr, column + dc);
    if (from !== null && board[from] === `${by}K`) {
      return true;
    }
  }
  const slides: [number[][], ChessKind[]][] = [
    [ROOK_DIRECTIONS, ["R", "Q"]],
    [BISHOP_DIRECTIONS, ["B", "Q"]],
  ];
  for (const [directions, kinds] of slides) {
    for (const [dr, dc] of directions) {
      let r = row + dr;
      let c = column + dc;
      let from = cellAt(r, c);
      while (from !== null) {
        const piece = board[from];
        if (piece) {
          if (colorOfPiece(piece) === by && kinds.includes(kindOfPiece(piece))) {
            return true;
          }
          break;
        }
        r += dr;
        c += dc;
        from = cellAt(r, c);
      }
    }
  }
  return false;
}

function kingCell(board: (ChessPiece | null)[], color: ChessColor): number {
  return board.indexOf(`${color}K`);
}

function isInCheck(board: (ChessPiece | null)[], color: ChessColor): boolean {
  const king = kingCell(board, color);
  return king !== -1 && isAttacked(board, king, opposite(color));
}

type ChessPosition = Pick<ChessState, "board" | "castling" | "enPassant">;

/** Destinations for the piece on `from`, ignoring whether the move leaves the own king in check. */
function pseudoLegalTargets(position: ChessPosition, from: number): number[] {
  const { board, castling, enPassant } = position;
  const piece = board[from];
  if (!piece) {
    return [];
  }
  const color = colorOfPiece(piece);
  const kind = kindOfPiece(piece);
  const row = rowOf(from);
  const column = columnOf(from);
  const targets: number[] = [];
  const isFreeOrEnemy = (cell: number) => board[cell] === null || colorOfPiece(board[cell]!) !== color;

  if (kind === "P") {
    const forward = color === "w" ? -1 : 1;
    const startRow = color === "w" ? 6 : 1;
    const one = cellAt(row + forward, column);
    if (one !== null && board[one] === null) {
      targets.push(one);
      const two = cellAt(row + 2 * forward, column);
      if (row === startRow && two !== null && board[two] === null) {
        targets.push(two);
      }
    }
    for (const dc of [-1, 1]) {
      const diagonal = cellAt(row + forward, column + dc);
      if (diagonal === null) {
        continue;
      }
      const target = board[diagonal];
      if ((target && colorOfPiece(target) !== color) || diagonal === enPassant) {
        targets.push(diagonal);
      }
    }
    return targets;
  }

  if (kind === "N" || kind === "K") {
    for (const [dr, dc] of kind === "N" ? KNIGHT_STEPS : KING_STEPS) {
      const to = cellAt(row + dr, column + dc);
      if (to !== null && isFreeOrEnemy(to)) {
        targets.push(to);
      }
    }
    if (kind === "K") {
      const homeRow = color === "w" ? 7 : 0;
      const enemy = opposite(color);
      const canCastle = (side: "K" | "Q") => castling[`${color}${side}` as keyof ChessCastling];
      if (from === cellAt(homeRow, 4) && !isAttacked(board, from, enemy)) {
        // King side: f and g empty and not attacked; rook on h.
        if (
          canCastle("K") &&
          board[from + 1] === null &&
          board[from + 2] === null &&
          board[from + 3] === `${color}R` &&
          !isAttacked(board, from + 1, enemy) &&
          !isAttacked(board, from + 2, enemy)
        ) {
          targets.push(from + 2);
        }
        // Queen side: b, c, d empty; c and d not attacked; rook on a.
        if (
          canCastle("Q") &&
          board[from - 1] === null &&
          board[from - 2] === null &&
          board[from - 3] === null &&
          board[from - 4] === `${color}R` &&
          !isAttacked(board, from - 1, enemy) &&
          !isAttacked(board, from - 2, enemy)
        ) {
          targets.push(from - 2);
        }
      }
    }
    return targets;
  }

  const directions = kind === "R" ? ROOK_DIRECTIONS : kind === "B" ? BISHOP_DIRECTIONS : [...ROOK_DIRECTIONS, ...BISHOP_DIRECTIONS];
  for (const [dr, dc] of directions) {
    let r = row + dr;
    let c = column + dc;
    let to = cellAt(r, c);
    while (to !== null) {
      if (board[to] === null) {
        targets.push(to);
      } else {
        if (colorOfPiece(board[to]!) !== color) {
          targets.push(to);
        }
        break;
      }
      r += dr;
      c += dc;
      to = cellAt(r, c);
    }
  }
  return targets;
}

interface AppliedBoard {
  board: (ChessPiece | null)[];
  captured: ChessPiece | null;
}

/** Moves the piece on the board (handles castling's rook, en passant and promotion). Does not check legality. */
function moveOnBoard(position: ChessPosition, from: number, to: number, promotion: PromotionKind): AppliedBoard {
  const board = [...position.board];
  const piece = board[from]!;
  const color = colorOfPiece(piece);
  const kind = kindOfPiece(piece);
  let captured = board[to];

  if (kind === "P" && to === position.enPassant && board[to] === null) {
    const victim = to + (color === "w" ? CHESS_SIZE : -CHESS_SIZE);
    captured = board[victim];
    board[victim] = null;
  }
  if (kind === "K" && Math.abs(to - from) === 2) {
    const isKingSide = to > from;
    const rookFrom = isKingSide ? from + 3 : from - 4;
    const rookTo = isKingSide ? from + 1 : from - 1;
    board[rookTo] = board[rookFrom];
    board[rookFrom] = null;
  }

  board[to] = piece;
  board[from] = null;
  const lastRow = color === "w" ? 0 : 7;
  if (kind === "P" && rowOf(to) === lastRow) {
    board[to] = `${color}${promotion}`;
  }
  return { board, captured };
}

/** Legal destinations for the piece on `from`. Exported for the board's move hints. */
export function legalTargets(position: ChessPosition, from: number): number[] {
  const piece = position.board[from];
  if (!piece) {
    return [];
  }
  const color = colorOfPiece(piece);
  return pseudoLegalTargets(position, from).filter(
    (to) => !isInCheck(moveOnBoard(position, from, to, "Q").board, color),
  );
}

function hasAnyLegalMove(position: ChessPosition, color: ChessColor): boolean {
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    const piece = position.board[cell];
    if (piece && colorOfPiece(piece) === color && legalTargets(position, cell).length > 0) {
      return true;
    }
  }
  return false;
}

/**
 * Neither side can possibly mate: bare kings, a king with one bishop or knight against a bare
 * king, or only bishops left besides the kings and all on the same square color.
 */
function hasInsufficientMaterial(board: (ChessPiece | null)[]): boolean {
  const others = board
    .map((piece, cell) => ({ piece, cell }))
    .filter((entry): entry is { piece: ChessPiece; cell: number } => entry.piece !== null && kindOfPiece(entry.piece) !== "K");
  if (others.length === 0) {
    return true;
  }
  if (others.length === 1 && (kindOfPiece(others[0].piece) === "B" || kindOfPiece(others[0].piece) === "N")) {
    return true;
  }
  const squareColor = (cell: number) => (Math.floor(cell / CHESS_SIZE) + (cell % CHESS_SIZE)) % 2;
  return (
    others.every(({ piece }) => kindOfPiece(piece) === "B") &&
    others.every(({ cell }) => squareColor(cell) === squareColor(others[0].cell))
  );
}

/** The en passant square, only when the side to move can really capture there (as the repetition rule counts it). */
function usableEnPassant(position: ChessPosition, toMove: ChessColor): number | null {
  const target = position.enPassant;
  if (target === null) {
    return null;
  }
  const canTake = position.board.some(
    (piece, cell) => piece === `${toMove}P` && legalTargets(position, cell).includes(target),
  );
  return canTake ? target : null;
}

function positionKey(position: ChessPosition, toMove: ChessColor): string {
  const pieces = position.board.map((piece) => piece ?? "--").join("");
  const { wK, wQ, bK, bQ } = position.castling;
  return `${pieces}|${toMove}|${+wK}${+wQ}${+bK}${+bQ}|${usableEnPassant(position, toMove) ?? "-"}`;
}

function startingBoard(): (ChessPiece | null)[] {
  const board: (ChessPiece | null)[] = Array(CELL_COUNT).fill(null);
  BACK_RANK.forEach((kind, column) => {
    board[column] = `b${kind}`;
    board[CHESS_SIZE + column] = "bP";
    board[6 * CHESS_SIZE + column] = "wP";
    board[7 * CHESS_SIZE + column] = `w${kind}`;
  });
  return board;
}

function readPromotion(move: unknown): PromotionKind | null | undefined {
  const value = readStringField(move, "promotion");
  if (value === null) {
    return undefined;
  }
  return PROMOTION_KINDS.includes(value as PromotionKind) ? (value as PromotionKind) : null;
}

export const chessEngine: GameEngine<ChessState, EmptySecret> = {
  createInitialState(startingSeat) {
    const board = startingBoard();
    const castling = { wK: true, wQ: true, bK: true, bQ: true };
    return {
      state: {
        board,
        turnSeat: startingSeat,
        whiteSeat: startingSeat,
        castling,
        enPassant: null,
        halfmoveClock: 0,
        lastMove: null,
        inCheck: false,
        captured: { w: [], b: [] },
        positionCounts: { [positionKey({ board, castling, enPassant: null }, "w")]: 1 },
        endReason: null,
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
    const from = readIntegerField(move, "from", 0, CELL_COUNT - 1);
    const to = readIntegerField(move, "to", 0, CELL_COUNT - 1);
    const promotion = readPromotion(move);
    if (from === null || to === null || promotion === null) {
      return moveFailed("Pick a piece and a square.");
    }
    const color = colorOfSeat(state, seat);
    const piece = state.board[from];
    if (!piece || colorOfPiece(piece) !== color) {
      return moveFailed("Move one of your own pieces.");
    }
    if (!legalTargets(state, from).includes(to)) {
      return moveFailed(isInCheck(state.board, color) ? "You're in check! Protect your king." : "That piece can't move there.");
    }

    const kind = kindOfPiece(piece);
    const { board, captured } = moveOnBoard(state, from, to, promotion ?? "Q");

    // Moving a king or rook, or capturing a rook at home, loses those castling rights.
    const castling = { ...state.castling };
    if (kind === "K") {
      castling[`${color}K`] = false;
      castling[`${color}Q`] = false;
    }
    const rookHomes: [number, keyof ChessCastling][] = [[63, "wK"], [56, "wQ"], [7, "bK"], [0, "bQ"]];
    for (const [home, right] of rookHomes) {
      if (from === home || to === home) {
        castling[right] = false;
      }
    }

    const enPassant = kind === "P" && Math.abs(to - from) === 2 * CHESS_SIZE ? (from + to) / 2 : null;
    const halfmoveClock = kind === "P" || captured ? 0 : state.halfmoveClock + 1;
    const enemy = opposite(color);
    const nextPosition = { board, castling, enPassant };
    const key = positionKey(nextPosition, enemy);
    // A capture or pawn move can never be undone, so older positions can't repeat: forget them to keep the state small.
    const positionCounts = halfmoveClock === 0 ? { [key]: 1 } : { ...state.positionCounts, [key]: (state.positionCounts[key] ?? 0) + 1 };
    const inCheck = isInCheck(board, enemy);
    const capturedLists = captured
      ? { ...state.captured, [color]: [...state.captured[color], captured] }
      : state.captured;

    const next: ChessState = {
      ...state,
      board,
      castling,
      enPassant,
      halfmoveClock,
      positionCounts,
      inCheck,
      captured: capturedLists,
      lastMove: { from, to },
      turnSeat: otherSeat(seat),
    };

    if (!hasAnyLegalMove(nextPosition, enemy)) {
      return inCheck
        ? { ok: true, secret, state: { ...next, endReason: "checkmate", result: winResult(seat) } }
        : { ok: true, secret, state: { ...next, endReason: "stalemate", result: drawResult() } };
    }
    if (hasInsufficientMaterial(board)) {
      return { ok: true, secret, state: { ...next, endReason: "material", result: drawResult() } };
    }
    if (positionCounts[key] >= REPETITION_LIMIT) {
      return { ok: true, secret, state: { ...next, endReason: "repetition", result: drawResult() } };
    }
    if (halfmoveClock >= HALFMOVE_LIMIT) {
      return { ok: true, secret, state: { ...next, endReason: "fifty-moves", result: drawResult() } };
    }
    return { ok: true, secret, state: next };
  },
};
