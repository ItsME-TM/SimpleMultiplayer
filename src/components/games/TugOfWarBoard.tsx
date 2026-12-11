"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { SEAT_BACKGROUND_CLASS, SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import { TUG_STARTING_ENERGY, type TugOfWarMove, type TugOfWarState } from "@/lib/games/tugOfWar";
import type { Seat } from "@/lib/games/types";
import { seatName } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";

const SEATS: Seat[] = [0, 1];
const GOAL_CLASS: Record<Seat, string> = { 0: "bg-seat-0/40", 1: "bg-seat-1/40" };

export function TugOfWarBoard({ room, mySeat, isSending, onMove }: GameBoardProps<TugOfWarState>) {
  const { rope, energy, hasChosen, lastRound, stepsToWin } = room.state;
  const canBid = room.status === "playing" && mySeat !== null && !hasChosen[mySeat] && !isSending;
  const myEnergy = mySeat === null ? 0 : energy[mySeat];
  const [bidDraft, setBidDraft] = useState(5);
  const bid = Math.min(bidDraft, myEnergy);
  const positions = Array.from({ length: stepsToWin * 2 + 1 }, (_, index) => index - stepsToWin);

  function submit() {
    const move: TugOfWarMove = { bid };
    onMove(move);
  }

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="flex w-full max-w-md justify-between text-sm">
        {SEATS.map((seat) => (
          <div key={seat} className={`text-center ${SEAT_TEXT_CLASS[seat]}`}>
            <div className="font-semibold">
              {seatName(room, mySeat, seat)} {hasChosen[seat] && room.status === "playing" ? "· bid ✓" : ""}
            </div>
            <div className="text-xs text-muted">⚡ {energy[seat]} energy</div>
            <div className="mt-1 h-2 w-28 overflow-hidden rounded-full bg-line">
              <div className={`h-full ${SEAT_BACKGROUND_CLASS[seat]}`} style={{ width: `${(energy[seat] / TUG_STARTING_ENERGY) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>

      <div className="relative flex w-full max-w-md items-center justify-between">
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded bg-amber-700" />
        {positions.map((position) => {
          const isEnd = Math.abs(position) === stepsToWin;
          const endSeat: Seat = position < 0 ? 0 : 1;
          return (
            <div
              key={position}
              className={
                "relative z-10 flex h-10 w-10 items-center justify-center rounded-full text-xl transition-colors " +
                (position === rope ? "bg-warning text-2xl" : isEnd ? GOAL_CLASS[endSeat] : "bg-surface-raised")
              }
            >
              {position === rope ? <span className="animate-bump">🪢</span> : isEnd ? "🏁" : ""}
            </div>
          );
        })}
      </div>

      {lastRound && (
        <div key={lastRound.round} className="animate-pop-in rounded-2xl border border-line bg-surface-raised px-5 py-3 text-center text-sm">
          Round {lastRound.round}: {seatName(room, mySeat, 0)} bid <b>{lastRound.bids[0]}</b>, {seatName(room, mySeat, 1)} bid{" "}
          <b>{lastRound.bids[1]}</b> ·{" "}
          {lastRound.winnerSeat === null ? "Tie, the rope stays put." : `${seatName(room, mySeat, lastRound.winnerSeat)} pulled!`}
        </div>
      )}

      {mySeat !== null && room.status === "playing" && (
        <div className="flex w-full max-w-sm flex-col items-center gap-2">
          <input
            type="range"
            min={0}
            max={myEnergy}
            value={bid}
            disabled={!canBid}
            onChange={(event) => setBidDraft(Number(event.target.value))}
            className="w-full accent-[var(--color-accent)]"
          />
          <Button disabled={!canBid} onClick={submit}>
            {canBid ? `Secretly bid ${bid} energy` : "Bid locked in"}
          </Button>
        </div>
      )}
      <p className="text-xs text-muted">
        Each round both players secretly bid energy. The higher bid pulls the rope one step. Both bids are spent. Pull it{" "}
        {stepsToWin} steps to your side to win.
      </p>
    </div>
  );
}
