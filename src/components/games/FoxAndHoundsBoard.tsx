"use client";

import { useState } from "react";
import { FOX_BOARD_SIZE, pieceDestinations, type FoxAndHoundsMove, type FoxAndHoundsState } from "@/lib/games/foxAndHounds";
import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import { isMyTurn, seatName } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";

function isDark(index: number): boolean {
  return (Math.floor(index / FOX_BOARD_SIZE) + (index % FOX_BOARD_SIZE)) % 2 === 1;
}

export function FoxAndHoundsBoard({ room, mySeat, isSending, onMove }: GameBoardProps<FoxAndHoundsState>) {
  const { fox, hounds, foxSeat, lastMove } = room.state;
  const myTurn = isMyTurn(room, mySeat) && !isSending;
  const iAmFox = mySeat === foxSeat;
  const [selected, setSelected] = useState<number | null>(null);
  const myPieces = iAmFox ? [fox] : hounds;
  // The fox only has one piece, so it is always selected.
  const activePiece = iAmFox ? fox : selected !== null && hounds.includes(selected) ? selected : null;
  const targets = myTurn && activePiece !== null ? pieceDestinations(room.state, activePiece) : [];
  const houndSeat = foxSeat === 0 ? 1 : 0;

  function handleClick(index: number) {
    if (activePiece !== null && targets.includes(index)) {
      const move: FoxAndHoundsMove = { from: activePiece, to: index };
      setSelected(null);
      onMove(move);
      return;
    }
    setSelected(index);
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <p className="text-sm">
        <span className={SEAT_TEXT_CLASS[foxSeat]}>{seatName(room, mySeat, foxSeat)}</span> {mySeat === foxSeat ? "are" : "is"} the 🦊 ·{" "}
        <span className={SEAT_TEXT_CLASS[houndSeat]}>{seatName(room, mySeat, houndSeat)}</span> {mySeat === houndSeat ? "are" : "is"} the 🐕
      </p>
      <div className="grid w-full max-w-md grid-cols-8 overflow-hidden rounded-2xl border border-line">
        {Array.from({ length: FOX_BOARD_SIZE * FOX_BOARD_SIZE }, (_, index) => {
          const isTarget = targets.includes(index);
          const isMine = myTurn && myPieces.includes(index) && pieceDestinations(room.state, index).length > 0;
          const canClick = myTurn && (isTarget || (!iAmFox && isMine));
          const isLast = lastMove?.to === index || lastMove?.from === index;
          return (
            <button
              key={index}
              type="button"
              aria-label={`Square ${index + 1}`}
              disabled={!canClick}
              onClick={() => handleClick(index)}
              className={
                "relative flex aspect-square items-center justify-center text-2xl sm:text-3xl " +
                (isDark(index) ? (isLast ? "bg-amber-900" : "bg-green-900") : "bg-green-200") +
                (canClick ? " cursor-pointer select-none active:brightness-125" : " cursor-default") +
                (index === activePiece && myTurn ? " ring-4 ring-inset ring-warning" : "")
              }
            >
              {index === fox && <span className={`inline-block transition-transform ${lastMove?.to === index ? "animate-pop-in" : ""} ${index === activePiece && myTurn ? "scale-110" : ""}`}>🦊</span>}
              {hounds.includes(index) && <span className={`inline-block transition-transform ${lastMove?.to === index ? "animate-pop-in" : ""} ${index === activePiece && myTurn ? "scale-110" : ""}`}>🐕</span>}
              {isTarget && <span className="h-3 w-3 animate-pulse rounded-full bg-warning" />}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-muted">
        The fox moves one step diagonally any way and wins by reaching the bottom row. Hounds only move diagonally up and
        win by trapping the fox.
      </p>
    </div>
  );
}
