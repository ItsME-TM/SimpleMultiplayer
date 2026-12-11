"use client";

import { claimableCells, LAND_GRAB_SIZE, type LandGrabMove, type LandGrabState } from "@/lib/games/landGrab";
import { SEAT_BACKGROUND_CLASS } from "@/lib/games/seatStyles";
import { cellButtonClass, isMyTurn } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";
import { ScoreBar } from "./ScoreBar";

export function LandGrabBoard({ room, mySeat, isSending, onMove }: GameBoardProps<LandGrabState>) {
  const { board, scores, lastMoveIndex } = room.state;
  const myTurn = isMyTurn(room, mySeat) && !isSending;
  const claimable = new Set(myTurn && mySeat !== null ? claimableCells(board, mySeat) : []);

  return (
    <div className="flex flex-col items-center gap-4">
      <ScoreBar room={room} mySeat={mySeat} scores={scores} label="squares" />
      <div
        className="grid w-full max-w-sm gap-1 rounded-2xl border border-line bg-surface-raised p-1.5"
        style={{ gridTemplateColumns: `repeat(${LAND_GRAB_SIZE}, minmax(0, 1fr))` }}
      >
        {board.map((owner, cellIndex) => {
          const canPlay = claimable.has(cellIndex);
          const move: LandGrabMove = { cell: cellIndex };
          return (
            <button
              key={cellIndex}
              type="button"
              aria-label={`Row ${Math.floor(cellIndex / LAND_GRAB_SIZE) + 1}, column ${(cellIndex % LAND_GRAB_SIZE) + 1}`}
              disabled={!canPlay}
              onClick={() => onMove(move)}
              className={
                cellButtonClass(canPlay) +
                " rounded-md " +
                (owner !== null
                  ? `${SEAT_BACKGROUND_CLASS[owner]} ${cellIndex === lastMoveIndex ? "animate-pop-in ring-2 ring-ink/80" : ""}`
                  : canPlay
                    ? "bg-accent/25 ring-1 ring-accent/60"
                    : "bg-page/60")
              }
            />
          );
        })}
      </div>
      <p className="text-center text-xs text-muted">
        Claim a square touching your land (not diagonally). Can&apos;t grow? You&apos;re skipped. When nobody can grow, the
        most squares wins.
      </p>
    </div>
  );
}
