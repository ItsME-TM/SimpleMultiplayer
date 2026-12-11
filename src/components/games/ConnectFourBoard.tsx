"use client";

import type { CSSProperties } from "react";
import {
  CONNECT_FOUR_COLUMNS,
  CONNECT_FOUR_ROWS,
  toCellIndex,
  type ConnectFourMove,
  type ConnectFourState,
} from "@/lib/games/connectFour";
import { SEAT_BACKGROUND_CLASS } from "@/lib/games/seatStyles";
import type { GameBoardProps } from "./gameBoardProps";

const COLUMN_INDEXES = Array.from({ length: CONNECT_FOUR_COLUMNS }, (_, index) => index);
const ROW_INDEXES = Array.from({ length: CONNECT_FOUR_ROWS }, (_, index) => index);

export function ConnectFourBoard({ room, mySeat, isSending, onMove }: GameBoardProps<ConnectFourState>) {
  const { board, turnSeat, winningCells, lastMoveIndex } = room.state;
  const isMyTurn = room.status === "playing" && mySeat !== null && turnSeat === mySeat;

  return (
    <div className="mx-auto w-full max-w-md rounded-3xl border border-line bg-accent-strong/30 p-2 sm:p-3">
      <div className="grid grid-cols-7 gap-1 sm:gap-2">
        {COLUMN_INDEXES.map((column) => {
          const columnIsFull = board[toCellIndex(0, column)] !== null;
          const canPlay = isMyTurn && !columnIsFull && !isSending;
          const move: ConnectFourMove = { column };

          return (
            <button
              key={column}
              type="button"
              aria-label={`Drop in column ${column + 1}`}
              disabled={!canPlay}
              onClick={() => onMove(move)}
              className={
                "group flex flex-col gap-1 rounded-xl p-0.5 transition sm:gap-2 " +
                (canPlay ? "cursor-pointer hover:bg-white/10 active:bg-white/20" : "cursor-default")
              }
            >
              {ROW_INDEXES.map((row) => {
                const cellIndex = toCellIndex(row, column);
                const cell = board[cellIndex];
                const isWinningCell = winningCells.includes(cellIndex);
                const isLastMove = cellIndex === lastMoveIndex;

                return (
                  <span key={row} className="relative aspect-square w-full rounded-full bg-page">
                    {cell !== null && (
                      <span
                        className={
                          `absolute inset-0 rounded-full ${SEAT_BACKGROUND_CLASS[cell]} ` +
                          (isLastMove ? "animate-disc-drop " : "") +
                          (isWinningCell ? "animate-win-pulse ring-4 ring-warning ring-inset" : "")
                        }
                        // The disc falls from above the board, further for lower rows.
                        style={isLastMove ? ({ "--drop-from": `-${(row + 1) * 125}%`, "--drop-rows": row + 1 } as CSSProperties) : undefined}
                      />
                    )}
                  </span>
                );
              })}
            </button>
          );
        })}
      </div>
    </div>
  );
}
