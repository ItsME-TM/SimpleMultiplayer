"use client";

import { PARTY_LINE_SIZE, type PartyLineMove, type PartyLineState } from "@/lib/games/partyLine";
import { SEAT_BACKGROUND_CLASS } from "@/lib/games/seatStyles";
import { isMyTurn, PRESS_CLASS } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";

export function PartyLineBoard({ room, mySeat, isSending, onMove }: GameBoardProps<PartyLineState>) {
  const { board, winningCells, lastMoveIndex } = room.state;
  const myTurn = isMyTurn(room, mySeat) && !isSending;

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className="grid w-full max-w-md gap-1 rounded-2xl border border-line bg-surface-raised p-1.5"
        style={{ gridTemplateColumns: `repeat(${PARTY_LINE_SIZE}, minmax(0, 1fr))` }}
      >
        {board.map((cell, cellIndex) => {
          const canPlay = myTurn && cell === null;
          const isWinning = winningCells.includes(cellIndex);
          const move: PartyLineMove = { cell: cellIndex };
          return (
            <button
              key={cellIndex}
              type="button"
              aria-label={`Row ${Math.floor(cellIndex / PARTY_LINE_SIZE) + 1}, column ${(cellIndex % PARTY_LINE_SIZE) + 1}`}
              disabled={!canPlay}
              onClick={() => onMove(move)}
              className={
                "group flex aspect-square items-center justify-center rounded-md bg-page/60 transition " +
                (canPlay ? `cursor-pointer hover:bg-accent/20 ${PRESS_CLASS}` : "cursor-default")
              }
            >
              {cell !== null && (
                <span
                  className={
                    `h-4/5 w-4/5 animate-pop-in rounded-full ${SEAT_BACKGROUND_CLASS[cell]} ` +
                    (isWinning ? "animate-win-pulse ring-2 ring-warning" : cellIndex === lastMoveIndex ? "ring-2 ring-ink/70" : "")
                  }
                />
              )}
            </button>
          );
        })}
      </div>
      <p className="text-center text-xs text-muted">Four in a row (any direction) wins. Block whoever is about to win!</p>
    </div>
  );
}
