"use client";

import { useState } from "react";
import { canPlace, dominoCells, DOMINEERING_SIZE, type DomineeringMove, type DomineeringState } from "@/lib/games/domineering";
import { SEAT_BACKGROUND_CLASS, SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import { cellButtonClass, isMyTurn, seatName } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";

export function DomineeringBoard({ room, mySeat, isSending, onMove }: GameBoardProps<DomineeringState>) {
  const { board, lastPlaced } = room.state;
  const myTurn = isMyTurn(room, mySeat) && !isSending && mySeat !== null;
  const [hovered, setHovered] = useState<number | null>(null);
  const preview = myTurn && mySeat !== null && hovered !== null && canPlace(board, mySeat, hovered) ? dominoCells(mySeat, hovered) : null;

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className="grid w-full max-w-sm gap-0.5 rounded-xl border border-line bg-line p-0.5"
        style={{ gridTemplateColumns: `repeat(${DOMINEERING_SIZE}, minmax(0, 1fr))` }}
        onMouseLeave={() => setHovered(null)}
      >
        {board.map((cell, index) => {
          const canPlay = myTurn && mySeat !== null && canPlace(board, mySeat, index);
          const move: DomineeringMove = { cell: index };
          const isPreview = preview?.includes(index) ?? false;
          return (
            <button
              key={index}
              type="button"
              aria-label={`Square ${index + 1}`}
              disabled={!canPlay}
              onMouseEnter={() => setHovered(index)}
              // On touch there is no hover: preview the domino while the finger is down.
              onPointerDown={() => setHovered(index)}
              onClick={() => onMove(move)}
              className={
                `${cellButtonClass(canPlay)} ` +
                (cell !== null
                  ? `${SEAT_BACKGROUND_CLASS[cell]} ${lastPlaced.includes(index) ? "animate-pop-in" : ""}`
                  : isPreview
                    ? "bg-accent/60"
                    : "bg-surface-raised")
              }
            />
          );
        })}
      </div>
      <p className="text-xs text-muted">
        <span className={SEAT_TEXT_CLASS[0]}>{seatName(room, mySeat, 0)}</span> {mySeat === 0 ? "place" : "places"} vertical dominoes (tap the top
        square). <span className={SEAT_TEXT_CLASS[1]}>{seatName(room, mySeat, 1)}</span> {mySeat === 1 ? "place" : "places"} horizontal ones (tap the
        left square). If you can&apos;t fit one on your turn, you lose.
      </p>
    </div>
  );
}
