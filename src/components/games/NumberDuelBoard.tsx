"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { TextInput } from "@/components/ui/TextInput";
import {
  NUMBER_DUEL_MAX,
  NUMBER_DUEL_MIN,
  type GuessHint,
  type NumberDuelGuess,
  type NumberDuelMove,
  type NumberDuelPrivateView,
  type NumberDuelState,
} from "@/lib/games/numberDuel";
import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import type { Seat } from "@/lib/games/types";
import type { GameBoardProps } from "./gameBoardProps";

const SEATS: Seat[] = [0, 1];

const HINT_LABEL: Record<GuessHint, string> = {
  higher: "⬆️ higher",
  lower: "⬇️ lower",
  correct: "🎯 got it!",
};

/** The range a seat still has to search, worked out from its own hints. */
function remainingRange(guesses: NumberDuelGuess[], seat: Seat): [number, number] {
  let low = NUMBER_DUEL_MIN;
  let high = NUMBER_DUEL_MAX;
  for (const { seat: guesser, guess, hint } of guesses) {
    if (guesser !== seat) continue;
    if (hint === "higher") low = Math.max(low, guess + 1);
    if (hint === "lower") high = Math.min(high, guess - 1);
  }
  return [low, high];
}

function parseNumber(text: string): number | null {
  const value = Number(text);
  if (!Number.isInteger(value) || value < NUMBER_DUEL_MIN || value > NUMBER_DUEL_MAX) {
    return null;
  }
  return value;
}

export function NumberDuelBoard({ room, mySeat, isSending, privateView, onMove, pendingMove }: GameBoardProps<NumberDuelState>) {
  const { phase, hasPicked, turnSeat, guesses, revealedNumbers } = room.state;
  const [draft, setDraft] = useState("");
  const myNumber = (privateView as NumberDuelPrivateView | null)?.myNumber ?? null;
  const isPlaying = room.status === "playing" && mySeat !== null;

  const canPick = isPlaying && phase === "picking" && !hasPicked[mySeat];
  const canGuess = isPlaying && phase === "guessing" && turnSeat === mySeat;
  const draftNumber = parseNumber(draft);
  // A guess on its way: shown in your list until the server answers higher or lower.
  const sentMove = pendingMove as NumberDuelMove | null | undefined;
  const checkingGuess = sentMove?.type === "guess" ? sentMove.number : null;

  function nameOf(seat: Seat): string {
    return seat === mySeat ? "You" : (room.players[seat]?.name ?? "Opponent");
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (draftNumber === null || isSending) {
      return;
    }
    const move: NumberDuelMove = { type: canPick ? "pick" : "guess", number: draftNumber };
    setDraft("");
    onMove(move);
  }

  return (
    <div className="flex flex-col items-center gap-5">
      {mySeat !== null && myNumber !== null && (
        <p className="text-sm text-muted">
          Your secret number: <span className="font-mono text-lg font-bold text-ink">{myNumber}</span>
        </p>
      )}

      {(canPick || canGuess) && (
        <form onSubmit={handleSubmit} className="flex w-full max-w-xs gap-2">
          <TextInput
            type="number"
            inputMode="numeric"
            min={NUMBER_DUEL_MIN}
            max={NUMBER_DUEL_MAX}
            placeholder={canPick ? `Secret number (${NUMBER_DUEL_MIN}-${NUMBER_DUEL_MAX})` : "Your guess"}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            autoFocus
          />
          <Button type="submit" disabled={draftNumber === null || isSending}>
            {canPick ? "Lock in 🔒" : "Guess"}
          </Button>
        </form>
      )}

      {phase === "guessing" && (
        <div className="grid w-full max-w-md grid-cols-2 gap-3">
          {SEATS.map((seat) => {
            const [low, high] = remainingRange(guesses, seat);
            const seatGuesses = guesses.filter((entry) => entry.seat === seat);
            const pendingGuess = seat === mySeat ? checkingGuess : null;
            return (
              <div key={seat} className="rounded-2xl border border-line bg-surface-raised p-3">
                <div className={`text-xs font-semibold uppercase ${SEAT_TEXT_CLASS[seat]}`}>{nameOf(seat)}</div>
                <div className="mb-2 text-xs text-muted">
                  Range: {low}-{high}
                </div>
                <ul className="flex max-h-56 flex-col-reverse gap-1 overflow-y-auto text-sm">
                  {seatGuesses.map((entry, index) => (
                    <li key={index} className="flex animate-pop-in justify-between">
                      <span className="font-mono font-bold">{entry.guess}</span>
                      <span className="text-muted">{HINT_LABEL[entry.hint]}</span>
                    </li>
                  ))}
                  {pendingGuess !== null && (
                    <li className="flex animate-pending justify-between">
                      <span className="font-mono font-bold">{pendingGuess}</span>
                      <span className="text-muted">checking…</span>
                    </li>
                  )}
                  {seatGuesses.length === 0 && pendingGuess === null && <li className="text-muted">No guesses yet</li>}
                </ul>
              </div>
            );
          })}
        </div>
      )}

      {revealedNumbers && (
        <p className="text-sm text-muted">
          Secret numbers: {nameOf(0)} had <b className="text-ink">{revealedNumbers[0]}</b>, {nameOf(1)} had{" "}
          <b className="text-ink">{revealedNumbers[1]}</b>.
        </p>
      )}

      <p className="text-xs text-muted">
        Hide a number from {NUMBER_DUEL_MIN} to {NUMBER_DUEL_MAX}, then take turns guessing your friend&apos;s.
      </p>
    </div>
  );
}
