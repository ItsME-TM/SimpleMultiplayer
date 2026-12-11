"use client";

import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import type { TicTacToeCell, TicTacToeMove, TicTacToeState } from "@/lib/games/ticTacToe";
import type { GameBoardProps } from "./gameBoardProps";

const SEAT_MARKS = ["✕", "◯"] as const;

function CellMark({ cell }: { cell: TicTacToeCell }) {
  if (cell === null) {
    return null;
  }
  return <span className={`animate-pop-in ${SEAT_TEXT_CLASS[cell]}`}>{SEAT_MARKS[cell]}</span>;
}

export function TicTacToeBoard({ room, mySeat, isSending, onMove }: GameBoardProps<TicTacToeState>) {
  const { board, turnSeat, winningCells } = room.state;
  const isMyTurn = room.status === "playing" && mySeat !== null && turnSeat === mySeat;

  return (
    <div className="mx-auto grid w-full max-w-xs grid-cols-3 gap-2 sm:max-w-sm">
      {board.map((cell, cellIndex) => {
        const isWinningCell = winningCells.includes(cellIndex);
        const canPlay = isMyTurn && cell === null && !isSending;
        const move: TicTacToeMove = { cell: cellIndex };

        return (
          <button
            key={cellIndex}
            type="button"
            aria-label={`Cell ${cellIndex + 1}`}
            disabled={!canPlay}
            onClick={() => onMove(move)}
            className={
              "flex aspect-square select-none items-center justify-center rounded-2xl border text-5xl font-bold transition sm:text-6xl " +
              (isWinningCell ? "animate-win-pulse border-warning bg-warning/15 " : "border-line bg-surface-raised ") +
              (canPlay ? "cursor-pointer hover:border-accent hover:bg-accent/10 active:scale-95 active:bg-accent/20" : "cursor-default")
            }
          >
            <CellMark cell={cell} />
          </button>
        );
      })}
    </div>
  );
}
