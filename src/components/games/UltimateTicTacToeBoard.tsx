"use client";

import type { UltimateTicTacToeMove, UltimateTicTacToeState } from "@/lib/games/ultimateTicTacToe";
import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import { isMyTurn } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";

const MARKS = ["✕", "◯"] as const;
const NINE = Array.from({ length: 9 }, (_, index) => index);

export function UltimateTicTacToeBoard({ room, mySeat, isSending, onMove }: GameBoardProps<UltimateTicTacToeState>) {
  const { cells, miniOutcomes, activeBoard, lastMove, winningBoards } = room.state;
  const myTurn = isMyTurn(room, mySeat) && !isSending;

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="grid w-full max-w-md grid-cols-3 gap-2">
        {NINE.map((board) => {
          const outcome = miniOutcomes[board];
          const isOpen = outcome === null && (activeBoard === null || activeBoard === board);
          const highlight = room.status === "playing" && isOpen;
          return (
            <div
              key={board}
              className={
                "relative grid grid-cols-3 gap-0.5 rounded-xl border-2 p-1 " +
                (winningBoards.includes(board) ? "animate-win-pulse border-warning bg-warning/15 " : highlight ? "border-accent bg-accent/10 " : "border-line bg-surface-raised ")
              }
            >
              {NINE.map((cell) => {
                const index = board * 9 + cell;
                const mark = cells[index];
                const canPlay = myTurn && isOpen && mark === null;
                const move: UltimateTicTacToeMove = { board, cell };
                return (
                  <button
                    key={cell}
                    type="button"
                    aria-label={`Board ${board + 1}, square ${cell + 1}`}
                    disabled={!canPlay}
                    onClick={() => onMove(move)}
                    className={
                      "flex aspect-square select-none items-center justify-center rounded-md bg-page/60 text-sm font-bold transition sm:text-lg " +
                      (index === lastMove ? "ring-2 ring-warning " : "") +
                      (canPlay ? "cursor-pointer hover:bg-accent/30 active:scale-90 active:bg-accent/50" : "cursor-default")
                    }
                  >
                    {mark !== null && <span className={`${index === lastMove ? "animate-pop-in " : ""}${SEAT_TEXT_CLASS[mark]}`}>{MARKS[mark]}</span>}
                  </button>
                );
              })}
              {outcome !== null && (
                <div className="absolute inset-0 flex animate-pop-in items-center justify-center rounded-xl bg-page/70 text-6xl font-bold">
                  {outcome === "draw" ? <span className="text-muted">–</span> : <span className={SEAT_TEXT_CLASS[outcome]}>{MARKS[outcome]}</span>}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-xs text-muted">
        Win a small board with three in a row. The square you pick sends your friend to that board. Win three boards in a
        row to win.
      </p>
    </div>
  );
}
