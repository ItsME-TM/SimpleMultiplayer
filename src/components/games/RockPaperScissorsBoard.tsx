"use client";

import {
  RPS_CHOICES,
  type RockPaperScissorsMove,
  type RockPaperScissorsState,
  type RpsChoice,
} from "@/lib/games/rockPaperScissors";
import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import type { Seat } from "@/lib/games/types";
import type { GameBoardProps } from "./gameBoardProps";

const CHOICE_EMOJI: Record<RpsChoice, string> = {
  rock: "✊",
  paper: "✋",
  scissors: "✌️",
};

const SEATS: Seat[] = [0, 1];

export function RockPaperScissorsBoard({ room, mySeat, isSending, onMove }: GameBoardProps<RockPaperScissorsState>) {
  const { scores, hasChosen, lastRound, winsNeeded } = room.state;
  const canPick = room.status === "playing" && mySeat !== null && !hasChosen[mySeat] && !isSending;

  function nameOf(seat: Seat): string {
    if (seat === mySeat) {
      return "You";
    }
    return room.players[seat]?.name ?? "Opponent";
  }

  function describeRoundWinner(winnerSeat: Seat | null): string {
    if (winnerSeat === null) {
      return "Tie round";
    }
    return winnerSeat === mySeat ? "You won the round" : `${nameOf(winnerSeat)} won the round`;
  }

  return (
    <div className="flex flex-col items-center gap-6">
      <div className="flex items-center gap-6 text-center">
        {SEATS.map((seat) => (
          <div key={seat} className="min-w-24">
            <div key={scores[seat]} className={`animate-bump text-4xl font-bold ${SEAT_TEXT_CLASS[seat]}`}>{scores[seat]}</div>
            <div className="text-xs text-muted">
              {nameOf(seat)} {hasChosen[seat] && room.status === "playing" ? "· picked ✓" : ""}
            </div>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted">First to {winsNeeded} wins</p>

      {lastRound && (
        <div key={lastRound.round} className="animate-pop-in rounded-2xl border border-line bg-surface-raised px-5 py-3 text-center">
          <div className="text-xs text-muted">Round {lastRound.round}</div>
          <div className="my-1 flex items-center justify-center gap-4 text-4xl">
            {/* Both hands shake in, then the round winner's hand bumps. */}
            {SEATS.map((seat) => (
              <span
                key={seat}
                title={nameOf(seat)}
                className={
                  "inline-block " +
                  (lastRound.winnerSeat === seat ? "animate-bump" : lastRound.winnerSeat === null ? "animate-shake" : "opacity-60")
                }
                style={seat === 1 ? { order: 2 } : undefined}
              >
                {CHOICE_EMOJI[lastRound.choices[seat]]}
              </span>
            ))}
            <span className="order-1 text-sm text-muted">vs</span>
          </div>
          <div className="text-sm font-semibold">{describeRoundWinner(lastRound.winnerSeat)}</div>
        </div>
      )}

      {mySeat !== null && (
        <div className="grid w-full max-w-sm grid-cols-3 gap-3">
          {RPS_CHOICES.map((choice) => {
            const move: RockPaperScissorsMove = { choice };
            return (
              <button
                key={choice}
                type="button"
                disabled={!canPick}
                onClick={() => onMove(move)}
                className={
                  "flex aspect-square flex-col items-center justify-center gap-1 rounded-2xl border border-line " +
                  "bg-surface-raised text-5xl transition disabled:cursor-not-allowed disabled:opacity-40 " +
                  (canPick ? "select-none hover:-translate-y-1 hover:border-accent active:scale-90 active:bg-accent/20" : "")
                }
              >
                {CHOICE_EMOJI[choice]}
                <span className="text-xs capitalize text-muted">{choice}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
