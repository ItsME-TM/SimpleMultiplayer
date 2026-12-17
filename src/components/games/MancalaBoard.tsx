"use client";

import { pitIndexes, storeIndex, type MancalaMove, type MancalaState } from "@/lib/games/mancala";
import { SEAT_BORDER_CLASS, SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import type { Seat } from "@/lib/games/types";
import { isMyTurn, seatName } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";

export function MancalaBoard({ room, mySeat, viewSeat, isSending, onMove }: GameBoardProps<MancalaState>) {
  const { slots, lastSown, extraTurn, turnSeat } = room.state;
  const myTurn = isMyTurn(room, mySeat) && !isSending;
  const bottomSeat: Seat = (viewSeat === undefined ? mySeat : viewSeat) ?? 0;
  const topSeat: Seat = bottomSeat === 0 ? 1 : 0;
  // Seeds travel counter-clockwise: left-to-right along the bottom, right-to-left along the top.
  const bottomPits = pitIndexes(bottomSeat);
  const topPits = [...pitIndexes(topSeat)].reverse();

  function renderPit(index: number, owner: Seat) {
    const canPlay = myTurn && owner === mySeat && slots[index] > 0;
    const move: MancalaMove = { pit: index };
    return (
      <button
        key={index}
        type="button"
        disabled={!canPlay}
        onClick={() => onMove(move)}
        className={
          "flex aspect-square flex-col items-center justify-center rounded-full border-2 bg-amber-950/60 text-lg font-bold transition " +
          (lastSown.includes(index) ? "border-warning " : "border-amber-800 ") +
          (canPlay ? "cursor-pointer select-none hover:-translate-y-0.5 hover:border-accent active:scale-90" : "cursor-default")
        }
      >
        {/* Pits that just got a seed bump, so you can follow the sowing. */}
        <span key={`${slots[index]}-${lastSown.includes(index)}`} className={lastSown.includes(index) ? "inline-block animate-bump" : ""}>
          {slots[index]}
        </span>
        <span className="text-[10px] leading-none text-amber-200/70">{"•".repeat(Math.min(slots[index], 6))}</span>
      </button>
    );
  }

  function renderStore(seat: Seat) {
    return (
      <div className={`flex flex-col items-center justify-center rounded-full border-2 bg-amber-950/60 px-1 sm:px-2 ${SEAT_BORDER_CLASS[seat]}`}>
        <span key={slots[storeIndex(seat)]} className={`inline-block animate-bump text-2xl font-bold ${SEAT_TEXT_CLASS[seat]}`}>
          {slots[storeIndex(seat)]}
        </span>
        <span className="text-[10px] text-muted">{seatName(room, mySeat, seat)}</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex w-full max-w-xl items-stretch gap-1 rounded-3xl border border-amber-800 bg-amber-900/40 p-2 sm:gap-2 sm:p-3">
        {renderStore(topSeat)}
        <div className="grid flex-1 grid-cols-6 gap-1 sm:gap-2">
          {topPits.map((index) => renderPit(index, topSeat))}
          {bottomPits.map((index) => renderPit(index, bottomSeat))}
        </div>
        {renderStore(bottomSeat)}
      </div>
      {extraTurn && room.status === "playing" && (
        <p className="animate-pop-in text-sm text-success">{seatName(room, mySeat, turnSeat)} landed in the store and goes again!</p>
      )}
      <p className="text-xs text-muted">
        Pick a pit on your side to sow its seeds counter-clockwise. End in your store to go again; end in an empty pit of
        yours to capture the seeds across from it.
      </p>
    </div>
  );
}
