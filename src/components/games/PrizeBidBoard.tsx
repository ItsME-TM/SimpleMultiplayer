"use client";

import { type PrizeBidMove, type PrizeBidState } from "@/lib/games/prizeBid";
import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import { seatName } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";
import { ScoreBar } from "./ScoreBar";

export function PrizeBidBoard({ room, mySeat, isSending, onMove }: GameBoardProps<PrizeBidState>) {
  const { currentPrize, prizesLeft, hands, scores, hasChosen, lastRound } = room.state;
  const canPlay = room.status === "playing" && mySeat !== null && !hasChosen[mySeat] && !isSending;
  const opponent = mySeat === 1 ? 0 : 1;

  return (
    <div className="flex flex-col items-center gap-5">
      <ScoreBar room={room} mySeat={mySeat} scores={scores} label="points" />

      {room.status === "playing" && (
        <div className="flex flex-col items-center gap-1">
          <div className="text-xs text-muted">Prize up for grabs · {prizesLeft} more after this</div>
          <div key={currentPrize} className="animate-pop-in flex h-28 w-20 items-center justify-center rounded-xl border-2 border-warning bg-warning/15 text-4xl font-bold text-warning">
            {currentPrize}
          </div>
          <div className="text-xs text-muted">
            {hasChosen[opponent] ? `${seatName(room, mySeat, opponent)} has bid ✓` : ""}
          </div>
        </div>
      )}

      {lastRound && (
        <div key={lastRound.prize} className="animate-pop-in rounded-2xl border border-line bg-surface-raised px-5 py-2 text-center text-sm">
          Prize {lastRound.prize}: <span className={SEAT_TEXT_CLASS[0]}>{lastRound.bids[0]}</span> vs{" "}
          <span className={SEAT_TEXT_CLASS[1]}>{lastRound.bids[1]}</span> ·{" "}
          {lastRound.winnerSeat === null ? "Tie, nobody scores." : `${seatName(room, mySeat, lastRound.winnerSeat)} won it!`}
        </div>
      )}

      {mySeat !== null && (
        <div className="flex flex-col items-center gap-2">
          <div className="text-xs text-muted">{canPlay ? "Your hand: tap a card to bid it" : "Your hand"}</div>
          <div className="flex max-w-md flex-wrap justify-center gap-1.5">
            {hands[mySeat].map((card) => {
              const move: PrizeBidMove = { card };
              return (
                <button
                  key={card}
                  type="button"
                  disabled={!canPlay}
                  onClick={() => onMove(move)}
                  className={
                    "flex h-14 w-10 items-center justify-center rounded-lg border border-line bg-white font-bold text-slate-900 transition " +
                    (canPlay ? "cursor-pointer select-none hover:-translate-y-1 hover:border-accent active:-translate-y-2 active:scale-105" : "cursor-default opacity-50")
                  }
                >
                  {card}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <p className="text-xs text-muted">
        Both players secretly play a card from 1 to 13. The higher card wins the prize&apos;s points; a tie wins nothing. Each
        card can be used once. {seatName(room, mySeat, opponent)} has {hands[opponent].length} cards left: {hands[opponent].join(", ")}.
      </p>
    </div>
  );
}
