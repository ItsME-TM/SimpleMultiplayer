"use client";

import {
  MEMORY_COLUMNS,
  MEMORY_FACES,
  type MemoryMatchMove,
  type MemoryMatchState,
} from "@/lib/games/memoryMatch";
import { SEAT_BORDER_CLASS } from "@/lib/games/seatStyles";
import type { GameBoardProps } from "./gameBoardProps";
import { ScoreBar } from "./ScoreBar";

export function MemoryMatchBoard({ room, mySeat, isSending, onMove, pendingMove }: GameBoardProps<MemoryMatchState>) {
  const { revealed, matchedBy, pendingCard, mismatch, scores, turnSeat } = room.state;
  const isMyTurn = room.status === "playing" && mySeat !== null && turnSeat === mySeat;
  // The card being turned over while the server looks up its picture.
  const turningCard = (pendingMove as MemoryMatchMove | null | undefined)?.card ?? null;

  return (
    <div className="flex flex-col items-center gap-4">
      <ScoreBar room={room} mySeat={mySeat} scores={scores} label="pairs" />
      <div
        className="grid w-full max-w-sm gap-2"
        style={{ gridTemplateColumns: `repeat(${MEMORY_COLUMNS}, minmax(0, 1fr))` }}
      >
        {revealed.map((faceId, card) => {
          const owner = matchedBy[card];
          const isFaceUp = faceId !== null;
          const isMismatch = mismatch.includes(card);
          const isTurning = card === turningCard && !isFaceUp;
          const canFlip = isMyTurn && owner === null && card !== pendingCard && !isSending;
          const move: MemoryMatchMove = { card };

          return (
            <button
              key={card}
              type="button"
              aria-label={isFaceUp ? `Card ${card + 1}: ${MEMORY_FACES[faceId]}` : `Card ${card + 1}, face down`}
              disabled={!canFlip}
              onClick={() => onMove(move)}
              className={
                "flex aspect-square items-center justify-center rounded-2xl border-2 text-4xl transition " +
                (owner !== null
                  ? `${SEAT_BORDER_CLASS[owner]} bg-surface-raised opacity-70 `
                  : isFaceUp
                    ? `${isMismatch ? "border-danger" : "border-warning"} bg-surface-raised `
                    : "border-line bg-accent-strong/40 ") +
                (isMismatch ? "animate-shake " : "") +
                (isTurning ? "animate-pending border-accent " : "") +
                (canFlip ? "cursor-pointer select-none hover:-translate-y-0.5 hover:border-accent active:scale-95" : "cursor-default")
              }
            >
              {isFaceUp ? (
                <span key={`${faceId}-${owner}`} className={`inline-block ${owner !== null ? "animate-bump" : "animate-flip-in"}`}>
                  {MEMORY_FACES[faceId]}
                </span>
              ) : (
                <span className={`text-2xl text-muted ${isTurning ? "inline-block animate-flip-in" : ""}`}>?</span>
              )}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-muted">Flip two cards. Find a pair to keep it and go again.</p>
    </div>
  );
}
