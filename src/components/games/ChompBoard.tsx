"use client";

import { useState } from "react";
import { biteCells, CHOMP_COLUMNS, CHOMP_POISON, type ChompMove, type ChompState } from "@/lib/games/chomp";
import { isMyTurn } from "./boardHelpers";
import { usePreviousBoard } from "./feedback";
import type { GameBoardProps } from "./gameBoardProps";

export function ChompBoard({ room, mySeat, isSending, onMove }: GameBoardProps<ChompState>) {
  const { remaining } = room.state;
  const myTurn = isMyTurn(room, mySeat) && !isSending;
  const [hovered, setHovered] = useState<number | null>(null);
  const previous = usePreviousBoard(remaining);
  const preview = myTurn && hovered !== null && remaining[hovered] ? biteCells(remaining, hovered) : [];

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className="grid w-full max-w-md gap-1 rounded-2xl bg-amber-950/40 p-2"
        style={{ gridTemplateColumns: `repeat(${CHOMP_COLUMNS}, minmax(0, 1fr))` }}
        onMouseLeave={() => setHovered(null)}
      >
        {remaining.map((isLeft, index) => {
          const canPlay = myTurn && isLeft;
          const move: ChompMove = { cell: index };
          return (
            <button
              key={index}
              type="button"
              aria-label={index === CHOMP_POISON ? "Poisoned piece" : `Piece ${index + 1}`}
              disabled={!canPlay}
              onMouseEnter={() => setHovered(index)}
              // On touch there is no hover: show the bite while the finger is down.
              onPointerDown={() => setHovered(index)}
              onClick={() => onMove(move)}
              className={
                "relative flex aspect-square select-none items-center justify-center rounded-md text-xl transition " +
                (!isLeft
                  ? "bg-transparent"
                  : preview.includes(index)
                    ? "scale-90 bg-amber-500/60"
                    : index === CHOMP_POISON
                      ? "bg-lime-800"
                      : "bg-amber-800 shadow-inner") +
                (canPlay ? " cursor-pointer" : " cursor-default")
              }
            >
              {isLeft && index === CHOMP_POISON ? "☠️" : ""}
              {!isLeft && previous?.[index] && (
                <span aria-hidden className="animate-capture-out absolute inset-0 rounded-md bg-amber-800" />
              )}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-muted">
        Tap a piece to eat it and everything below and to the right of it. Whoever has to eat the poisoned piece loses.
      </p>
    </div>
  );
}
