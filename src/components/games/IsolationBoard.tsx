"use client";

import { ISOLATION_SIZE, reachableCells, type IsolationMove, type IsolationState } from "@/lib/games/isolation";
import { SEAT_BACKGROUND_CLASS } from "@/lib/games/seatStyles";
import { cellButtonClass, isMyTurn } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";

export function IsolationBoard({ room, mySeat, isSending, onMove }: GameBoardProps<IsolationState>) {
  const { burned, positions } = room.state;
  const myTurn = isMyTurn(room, mySeat) && !isSending;
  const reachable = myTurn && mySeat !== null ? reachableCells(room.state, mySeat) : [];

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className="grid w-full max-w-sm gap-1"
        style={{ gridTemplateColumns: `repeat(${ISOLATION_SIZE}, minmax(0, 1fr))` }}
      >
        {burned.map((isBurned, index) => {
          const canPlay = reachable.includes(index);
          const occupant = positions[0] === index ? 0 : positions[1] === index ? 1 : null;
          const move: IsolationMove = { cell: index };
          return (
            <button
              key={index}
              type="button"
              aria-label={`Square ${index + 1}`}
              disabled={!canPlay}
              onClick={() => onMove(move)}
              className={
                `${cellButtonClass(canPlay)} rounded-lg text-2xl ` +
                (isBurned ? "bg-black/60" : canPlay ? "bg-accent/30" : "bg-surface-raised")
              }
            >
              {isBurned && <span className="animate-pop-in opacity-60">🔥</span>}
              {occupant !== null && (
                <span className={`absolute inset-1 flex animate-pop-in items-center justify-center rounded-full text-xl shadow-md ${SEAT_BACKGROUND_CLASS[occupant]}`}>
                  ♛
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-muted">
        Move any distance in a straight line (like a chess queen) without crossing fire or your friend. The square you
        leave burns. Can&apos;t move on your turn? You lose.
      </p>
    </div>
  );
}
