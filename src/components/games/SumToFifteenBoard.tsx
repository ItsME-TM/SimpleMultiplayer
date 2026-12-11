"use client";

import { SEAT_BACKGROUND_CLASS, SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import { numbersOf, SUM_NUMBERS, SUM_TARGET, type SumToFifteenMove, type SumToFifteenState } from "@/lib/games/sumToFifteen";
import type { Seat } from "@/lib/games/types";
import { isMyTurn, seatName } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";

const SEATS: Seat[] = [0, 1];

export function SumToFifteenBoard({ room, mySeat, isSending, onMove }: GameBoardProps<SumToFifteenState>) {
  const { owners, winningNumbers } = room.state;
  const myTurn = isMyTurn(room, mySeat) && !isSending;

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="grid w-full max-w-sm grid-cols-3 gap-3">
        {SUM_NUMBERS.map((number) => {
          const owner = owners[number - 1];
          const canPlay = myTurn && owner === null;
          const move: SumToFifteenMove = { number };
          return (
            <button
              key={number}
              type="button"
              disabled={!canPlay}
              onClick={() => onMove(move)}
              className={
                "flex aspect-square items-center justify-center rounded-2xl border text-4xl font-bold transition " +
                (owner !== null ? `${SEAT_BACKGROUND_CLASS[owner]} border-transparent text-page ` : "border-line bg-surface-raised ") +
                (winningNumbers.includes(number) ? "animate-win-pulse ring-4 ring-warning " : "") +
                (canPlay ? "cursor-pointer select-none hover:-translate-y-1 hover:border-accent active:scale-95 active:bg-accent/20" : "cursor-default")
              }
            >
              <span key={owner ?? "free"} className={owner !== null ? "animate-pop-in" : ""}>
                {number}
              </span>
            </button>
          );
        })}
      </div>
      <div className="flex gap-8 text-sm">
        {SEATS.map((seat) => (
          <div key={seat} className={`text-center ${SEAT_TEXT_CLASS[seat]}`}>
            <div className="font-semibold">{seatName(room, mySeat, seat)}</div>
            <div>{numbersOf(owners, seat).join(" · ") || "–"}</div>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted">
        Take turns claiming numbers. The first to hold any three that add up to exactly {SUM_TARGET} wins.
      </p>
    </div>
  );
}
