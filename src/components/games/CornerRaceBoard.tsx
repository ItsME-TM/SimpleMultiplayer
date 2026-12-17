"use client";

import { useState } from "react";
import {
  CORNER_RACE_SIZE,
  cornerRaceDestinations,
  isHomeCamp,
  type CornerRaceMove,
  type CornerRaceState,
} from "@/lib/games/cornerRace";
import { SEAT_BACKGROUND_CLASS } from "@/lib/games/seatStyles";
import { isMyTurn } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";

export function CornerRaceBoard({ room, mySeat, viewSeat, isSending, onMove }: GameBoardProps<CornerRaceState>) {
  const { board, lastMove } = room.state;
  const myTurn = isMyTurn(room, mySeat) && !isSending;
  const [selected, setSelected] = useState<number | null>(null);
  const activePiece = myTurn && selected !== null && board[selected] === mySeat ? selected : null;
  const targets = activePiece !== null ? cornerRaceDestinations(board, activePiece) : [];
  // Seat 1 sees the board flipped so their camp is at the bottom too.
  const order = Array.from({ length: CORNER_RACE_SIZE * CORNER_RACE_SIZE }, (_, index) => index);
  const cells = (viewSeat === undefined ? mySeat : viewSeat) === 1 ? [...order].reverse() : order;

  function handleClick(index: number) {
    if (activePiece !== null && targets.includes(index)) {
      const move: CornerRaceMove = { from: activePiece, to: index };
      setSelected(null);
      onMove(move);
      return;
    }
    setSelected(index);
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="grid w-full max-w-md grid-cols-8 gap-0.5 rounded-xl border border-line bg-line p-0.5">
        {cells.map((index) => {
          const piece = board[index];
          const isTarget = targets.includes(index);
          const canClick = myTurn && (isTarget || piece === mySeat);
          const campClass = isHomeCamp(0, index) ? "bg-seat-0/15" : isHomeCamp(1, index) ? "bg-seat-1/15" : "bg-surface-raised";
          const isLast = lastMove?.from === index || lastMove?.to === index;
          return (
            <button
              key={index}
              type="button"
              aria-label={`Square ${index + 1}`}
              disabled={!canClick}
              onClick={() => handleClick(index)}
              className={
                `relative flex aspect-square items-center justify-center rounded-sm ${campClass} ` +
                (isLast ? "ring-1 ring-inset ring-warning/70 " : "") +
                (canClick ? "cursor-pointer active:brightness-150" : "cursor-default")
              }
            >
              {piece !== null && (
                <span
                  className={
                    `h-3/4 w-3/4 rounded-full border-2 border-black/30 shadow transition-transform ${SEAT_BACKGROUND_CLASS[piece]} ` +
                    (index === activePiece ? "scale-110 ring-4 ring-warning " : "") +
                    (lastMove?.to === index ? "animate-pop-in" : "")
                  }
                />
              )}
              {isTarget && <span className="h-3 w-3 animate-pulse rounded-full bg-warning" />}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-muted">
        Move a piece one step in any direction, or hop over any piece, chaining as many hops as you like. Fill the opposite
        corner first to win.
      </p>
    </div>
  );
}
