"use client";

import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import { UNIQUE_PICK_MAX, type UniquePickMove, type UniquePickState } from "@/lib/games/uniquePick";
import { PRESS_CLASS, seatName } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";
import { ScoreBar } from "./ScoreBar";

const NUMBERS = Array.from({ length: UNIQUE_PICK_MAX }, (_, index) => index + 1);

export function UniquePickBoard({ room, mySeat, isSending, privateView, onMove }: GameBoardProps<UniquePickState>) {
  const { hasChosen, scores, lastReveal, target, round } = room.state;
  const myPick = (privateView as { pick?: number | null } | null)?.pick ?? null;
  const canPick = room.status === "playing" && mySeat !== null && !hasChosen[mySeat] && !isSending;
  const waitingOn = hasChosen.flatMap((chosen, seat) => (chosen ? [] : [seat]));

  return (
    <div className="flex flex-col items-center gap-4">
      <ScoreBar room={room} mySeat={mySeat} scores={scores} label={`of ${target}`} />

      {lastReveal && (
        <div key={lastReveal.round} className="w-full max-w-md animate-pop-in rounded-xl border border-line bg-page/50 p-3 text-center">
          <p className="mb-2 text-xs font-semibold text-muted uppercase">Round {lastReveal.round} picks</p>
          <div className="flex flex-wrap justify-center gap-2">
            {lastReveal.picks.map((pick, seat) => (
              <span
                key={seat}
                className={
                  "animate-flip-in rounded-lg border px-2.5 py-1 text-sm " +
                  (seat === lastReveal.winnerSeat ? "border-warning font-bold" : "border-line")
                }
              >
                <span className={SEAT_TEXT_CLASS[seat]}>{seatName(room, mySeat, seat)}</span> {pick}
              </span>
            ))}
          </div>
          <p className="mt-2 text-sm">
            {lastReveal.winnerSeat === null
              ? "Every number was picked twice. Nobody scores!"
              : `${seatName(room, mySeat, lastReveal.winnerSeat)} had the lowest unique number: +${lastReveal.picks[lastReveal.winnerSeat]}`}
          </p>
        </div>
      )}

      {room.status === "playing" && mySeat !== null && (
        <>
          <p className="text-sm text-muted">
            {hasChosen[mySeat]
              ? `You picked ${myPick ?? "…"}. Waiting for ${waitingOn.map((seat) => seatName(room, mySeat, seat)).join(", ")}.`
              : `Round ${round}: pick your secret number.`}
          </p>
          <div className="grid grid-cols-5 gap-2">
            {NUMBERS.map((number) => {
              const move: UniquePickMove = { pick: number };
              const isMine = hasChosen[mySeat] && myPick === number;
              return (
                <button
                  key={number}
                  type="button"
                  disabled={!canPick}
                  onClick={() => onMove(move)}
                  className={
                    "h-12 w-12 rounded-xl border text-lg font-bold transition sm:h-14 sm:w-14 " +
                    (isMine
                      ? "border-accent bg-accent text-on-accent"
                      : canPick
                        ? `border-line bg-surface-raised hover:border-accent ${PRESS_CLASS}`
                        : "border-line bg-surface-raised opacity-50")
                  }
                >
                  {number}
                </button>
              );
            })}
          </div>
        </>
      )}
      <p className="text-center text-xs text-muted">
        Everyone picks 1-{UNIQUE_PICK_MAX} in secret. The lowest number that nobody else picked scores its value. First to{" "}
        {target} wins.
      </p>
    </div>
  );
}
