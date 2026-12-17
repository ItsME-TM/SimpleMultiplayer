"use client";

import { useState } from "react";
import { CHECKERS_SIZE, isDarkSquare, legalSteps, type CheckersMove, type CheckersState } from "@/lib/games/checkers";
import { SEAT_BACKGROUND_CLASS } from "@/lib/games/seatStyles";
import { isMyTurn } from "./boardHelpers";
import { usePreviousBoard } from "./feedback";
import type { GameBoardProps } from "./gameBoardProps";

export function CheckersBoard({ room, mySeat, viewSeat, isSending, onMove }: GameBoardProps<CheckersState>) {
  const { board, lastMove, jumpingFrom } = room.state;
  const myTurn = isMyTurn(room, mySeat) && !isSending;
  const [selected, setSelected] = useState<number | null>(null);
  const previousBoard = usePreviousBoard(board);
  const steps = myTurn && mySeat !== null ? legalSteps(room.state, mySeat) : [];
  const activeFrom = jumpingFrom ?? selected;
  const targets = steps.filter((step) => step.from === activeFrom).map((step) => step.to);
  const movable = new Set(steps.map((step) => step.from));
  // Show the board from your own side.
  const order = Array.from({ length: CHECKERS_SIZE * CHECKERS_SIZE }, (_, index) => index);
  const cells = (viewSeat === undefined ? mySeat : viewSeat) === 1 ? [...order].reverse() : order;
  const mustJump = steps.some((step) => step.captured !== null);

  function handleClick(index: number) {
    if (activeFrom !== null && targets.includes(index)) {
      const move: CheckersMove = { from: activeFrom, to: index };
      setSelected(null);
      onMove(move);
      return;
    }
    if (jumpingFrom === null && movable.has(index)) {
      setSelected(index);
    }
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="grid w-full max-w-md grid-cols-8 overflow-hidden rounded-2xl border border-line">
        {cells.map((index) => {
          const piece = board[index];
          const isTarget = targets.includes(index);
          const canClick = myTurn && (isTarget || (jumpingFrom === null && movable.has(index)));
          const isLast = lastMove && (lastMove.from === index || lastMove.to === index);
          // A piece that vanished but didn't just move away was captured: let it pop out.
          const capturedPiece =
            !piece && previousBoard?.[index] && lastMove?.from !== index ? previousBoard[index] : null;
          return (
            <button
              key={index}
              type="button"
              aria-label={`Square ${index + 1}`}
              disabled={!canClick}
              onClick={() => handleClick(index)}
              className={
                "relative flex aspect-square items-center justify-center " +
                (isDarkSquare(index) ? (isLast ? "bg-amber-900" : "bg-stone-700") : "bg-stone-300") +
                (canClick ? " cursor-pointer active:brightness-125" : " cursor-default")
              }
            >
              {piece && (
                <span
                  className={
                    `flex h-4/5 w-4/5 select-none items-center justify-center rounded-full border-2 border-black/30 text-lg shadow-md transition-transform ${SEAT_BACKGROUND_CLASS[piece.seat]} ` +
                    (index === activeFrom
                      ? "scale-110 ring-4 ring-warning shadow-xl"
                      : movable.has(index) && myTurn
                        ? "ring-2 ring-white/50"
                        : "") +
                    (lastMove?.to === index ? " animate-pop-in" : "")
                  }
                >
                  {piece.king ? <span className="animate-pop-in">👑</span> : ""}
                </span>
              )}
              {capturedPiece && (
                <span
                  aria-hidden
                  className={`animate-capture-out absolute h-4/5 w-4/5 rounded-full border-2 border-black/30 ${SEAT_BACKGROUND_CLASS[capturedPiece.seat]}`}
                />
              )}
              {isTarget && <span className="h-3 w-3 animate-pulse rounded-full bg-warning" />}
            </button>
          );
        })}
      </div>
      {myTurn && (
        <p className="text-sm text-muted">
          {jumpingFrom !== null ? "Keep jumping with the same piece!" : mustJump ? "You must take a jump." : "Tap a piece, then a square."}
        </p>
      )}
      <p className="text-xs text-muted">Move diagonally forward. Jumps are forced. Reach the far row to become a king.</p>
    </div>
  );
}
