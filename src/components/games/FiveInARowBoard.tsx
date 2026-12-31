"use client";

import { FIVE_BOARD_SIZE, type FiveInARowMove, type FiveInARowState } from "@/lib/games/fiveInARow";
import { SEAT_BACKGROUND_CLASS } from "@/lib/games/seatStyles";
import { gameStateKey } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";
import { useConfirmTap } from "./useConfirmTap";

export function FiveInARowBoard({ room, mySeat, isSending, onMove }: GameBoardProps<FiveInARowState>) {
  const { board, turnSeat, winningCells, lastMoveIndex } = room.state;
  const isMyTurn = room.status === "playing" && mySeat !== null && turnSeat === mySeat;
  const { picked, tap } = useConfirmTap(gameStateKey(room.state));

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col items-center gap-2">
      <div className="w-full rounded-2xl border border-line bg-surface-raised p-1.5 sm:p-2">
        <div className="grid gap-px" style={{ gridTemplateColumns: `repeat(${FIVE_BOARD_SIZE}, minmax(0, 1fr))` }}>
          {board.map((cell, cellIndex) => {
            const canPlay = isMyTurn && cell === null && !isSending;
            const isWinningCell = winningCells.includes(cellIndex);
            const isLastMove = cellIndex === lastMoveIndex;
            const move: FiveInARowMove = { cell: cellIndex };

            return (
              <button
                key={cellIndex}
                type="button"
                aria-label={`Row ${Math.floor(cellIndex / FIVE_BOARD_SIZE) + 1}, column ${(cellIndex % FIVE_BOARD_SIZE) + 1}`}
                disabled={!canPlay}
                onClick={() => tap(cellIndex, () => onMove(move))}
                className={
                  "group relative flex aspect-square select-none items-center justify-center bg-page/60 " +
                  (canPlay ? "cursor-pointer active:bg-accent/30" : "cursor-default")
                }
              >
                {/* Grid lines through the middle of each cell, like a go board. */}
                <span className="absolute inset-x-0 top-1/2 h-px bg-line" />
                <span className="absolute inset-y-0 left-1/2 w-px bg-line" />
                {cell === null && canPlay && picked === cellIndex && mySeat !== null && (
                  <span className={`relative h-4/5 w-4/5 rounded-full opacity-60 ring-2 ring-ink ${SEAT_BACKGROUND_CLASS[mySeat]}`} />
                )}
                {cell === null && canPlay && picked !== cellIndex && (
                  <span className="relative h-3/4 w-3/4 rounded-full opacity-0 transition group-hover:opacity-40 group-active:opacity-60 bg-ink" />
                )}
                {cell !== null && (
                  <span
                    className={
                      `animate-pop-in relative h-4/5 w-4/5 rounded-full ${SEAT_BACKGROUND_CLASS[cell]} ` +
                      (isWinningCell ? "animate-win-pulse ring-2 ring-warning " : "") +
                      (isLastMove && !isWinningCell ? "ring-2 ring-ink/70" : "")
                    }
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
      {picked !== null && <p className="text-xs text-muted">Tap the same spot again to place your stone.</p>}
    </div>
  );
}
