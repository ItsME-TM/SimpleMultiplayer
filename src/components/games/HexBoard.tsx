"use client";

import { HEX_SIZE, type HexMove, type HexState } from "@/lib/games/hex";
import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import type { Seat } from "@/lib/games/types";
import { gameStateKey, isMyTurn, seatName } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";
import { useConfirmTap } from "./useConfirmTap";

/** Pointy-top hexagons with a radius of 1: width √3, rows 1.5 apart, each row shifted half a cell right. */
const HEX_WIDTH = Math.sqrt(3);
const ROW_HEIGHT = 1.5;
const EDGE_GAP = 1.4;
const SEAT_FILL: Record<Seat, string> = { 0: "var(--color-seat-0)", 1: "var(--color-seat-1)" };
const CELLS = Array.from({ length: HEX_SIZE * HEX_SIZE }, (_, index) => index);

function center(row: number, column: number): [number, number] {
  return [(column + row / 2) * HEX_WIDTH, row * ROW_HEIGHT];
}

function hexPoints(x: number, y: number): string {
  return Array.from({ length: 6 }, (_, corner) => {
    const angle = (Math.PI / 3) * corner + Math.PI / 6;
    return `${(x + Math.cos(angle) * 0.96).toFixed(3)},${(y + Math.sin(angle) * 0.96).toFixed(3)}`;
  }).join(" ");
}

const LAST = HEX_SIZE - 1;
const [TOP_LEFT_X, TOP_Y] = center(0, 0);
const [TOP_RIGHT_X] = center(0, LAST);
const [BOTTOM_LEFT_X, BOTTOM_Y] = center(LAST, 0);
const [BOTTOM_RIGHT_X] = center(LAST, LAST);
/** Seat 0's edges (top and bottom) and seat 1's edges (left and right), drawn just outside the board. */
const EDGES: { seat: Seat; points: [number, number, number, number] }[] = [
  { seat: 0, points: [TOP_LEFT_X - HEX_WIDTH / 2, TOP_Y - EDGE_GAP, TOP_RIGHT_X + HEX_WIDTH / 2, TOP_Y - EDGE_GAP] },
  { seat: 0, points: [BOTTOM_LEFT_X - HEX_WIDTH / 2, BOTTOM_Y + EDGE_GAP, BOTTOM_RIGHT_X + HEX_WIDTH / 2, BOTTOM_Y + EDGE_GAP] },
  { seat: 1, points: [TOP_LEFT_X - EDGE_GAP, TOP_Y - 0.5, BOTTOM_LEFT_X - EDGE_GAP, BOTTOM_Y + 0.5] },
  { seat: 1, points: [TOP_RIGHT_X + EDGE_GAP, TOP_Y - 0.5, BOTTOM_RIGHT_X + EDGE_GAP, BOTTOM_Y + 0.5] },
];
const VIEW_MIN_X = TOP_LEFT_X - EDGE_GAP - 0.5;
const VIEW_MIN_Y = TOP_Y - EDGE_GAP - 0.5;
const VIEW_WIDTH = BOTTOM_RIGHT_X + EDGE_GAP + 0.5 - VIEW_MIN_X;
const VIEW_HEIGHT = BOTTOM_Y + EDGE_GAP + 0.5 - VIEW_MIN_Y;

export function HexBoard({ room, mySeat, isSending, onMove }: GameBoardProps<HexState>) {
  const { board, lastMoveIndex, winningPath } = room.state;
  const myTurn = isMyTurn(room, mySeat) && !isSending;
  const { picked, tap } = useConfirmTap(gameStateKey(room.state));

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <svg viewBox={`${VIEW_MIN_X} ${VIEW_MIN_Y} ${VIEW_WIDTH} ${VIEW_HEIGHT}`} className="w-full max-w-2xl">
        {EDGES.map(({ seat, points: [x1, y1, x2, y2] }) => (
          <line key={`${x1}-${y1}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={SEAT_FILL[seat]} strokeWidth={0.35} strokeLinecap="round" />
        ))}
        {CELLS.map((index) => {
          const [x, y] = center(Math.floor(index / HEX_SIZE), index % HEX_SIZE);
          const cell = board[index];
          const canPlay = myTurn && cell === null;
          const move: HexMove = { cell: index };
          const isHighlighted = winningPath.includes(index) || index === lastMoveIndex;
          return (
            <polygon
              key={index}
              points={hexPoints(x, y)}
              onClick={canPlay ? () => tap(index, () => onMove(move)) : undefined}
              fill={cell !== null ? SEAT_FILL[cell] : picked === index && mySeat !== null ? SEAT_FILL[mySeat] : "var(--color-surface-raised)"}
              fillOpacity={cell === null && picked === index ? 0.6 : 1}
              stroke={winningPath.includes(index) ? "var(--color-warning)" : isHighlighted || picked === index ? "white" : "var(--color-line)"}
              strokeWidth={isHighlighted || picked === index ? 0.18 : 0.08}
              className={
                "svg-piece " +
                (canPlay ? "cursor-pointer transition hover:fill-accent active:scale-90 " : "") +
                (index === lastMoveIndex ? "animate-pop-in " : "") +
                (winningPath.includes(index) ? "animate-win-pulse" : "")
              }
            >
              <title>{`Row ${Math.floor(index / HEX_SIZE) + 1}, column ${(index % HEX_SIZE) + 1}`}</title>
            </polygon>
          );
        })}
      </svg>
      {picked !== null && <p className="text-xs text-muted">Tap the same cell again to place your piece.</p>}
      <p className="text-xs text-muted">
        <span className={SEAT_TEXT_CLASS[0]}>{seatName(room, mySeat, 0)}</span> {mySeat === 0 ? "join" : "joins"} top to bottom.{" "}
        <span className={SEAT_TEXT_CLASS[1]}>{seatName(room, mySeat, 1)}</span> {mySeat === 1 ? "join" : "joins"} left to right.
        Someone always wins.
      </p>
    </div>
  );
}
