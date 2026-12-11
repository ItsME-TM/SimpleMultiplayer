"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import {
  BLUFF_FACES,
  isHigherBid,
  minimumBid,
  type BluffBid,
  type BluffDiceMove,
  type BluffDicePrivateView,
  type BluffDiceState,
  type BluffReveal,
} from "@/lib/games/bluffDice";
import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import type { Seat } from "@/lib/games/types";
import type { Room } from "@/lib/rooms/types";
import { isMyTurn, seatName } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";

const DIE_FACES = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
const SEATS: Seat[] = [0, 1];

function dieFace(value: number): string {
  return DIE_FACES[value - 1] ?? "🎲";
}

function bidText(bid: BluffBid): string {
  return `${bid.quantity} × ${dieFace(bid.face)}`;
}

function DiceRow({ dice, highlightFace }: { dice: number[]; highlightFace?: number }) {
  return (
    <div className="flex flex-wrap justify-center gap-1">
      {dice.map((value, index) => (
        <span
          key={index}
          // Dice tumble in one after another when the row first shows.
          style={{ animationDelay: `${index * 60}ms` }}
          className={`inline-block animate-dice-roll text-4xl leading-none [animation-fill-mode:both] ${highlightFace === value ? "text-accent" : highlightFace ? "opacity-40" : ""}`}
        >
          {dieFace(value)}
        </span>
      ))}
    </div>
  );
}

function HiddenCup({ count }: { count: number }) {
  return (
    <div className="flex flex-wrap justify-center gap-1" aria-label={`${count} hidden dice`}>
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-raised text-lg">
          ❔
        </span>
      ))}
    </div>
  );
}

function RevealPanel({ room, mySeat, reveal }: { room: Room; mySeat: Seat | null; reveal: BluffReveal }) {
  const bidder = seatName(room, mySeat, reveal.bidderSeat);
  const caller = seatName(room, mySeat, reveal.callerSeat);
  const loser = seatName(room, mySeat, reveal.loserSeat);
  const wasBluff = reveal.loserSeat === reveal.bidderSeat;
  const bidderPossessive = bidder === "You" ? "your" : `${bidder}'s`;
  // Green when the viewer kept their dice, red when they lost one (neutral for spectators).
  const toneClass = mySeat === null ? "text-accent" : reveal.loserSeat === mySeat ? "text-danger" : "text-success";
  return (
    <div className="flex w-full flex-col gap-3 rounded-xl border border-line bg-surface-raised/60 p-4 text-center">
      <p className="text-sm">
        {caller} called {bidderPossessive} bid of <span className="font-bold">{bidText(reveal.bid)}</span>. There{" "}
        {reveal.count === 1 ? "was" : "were"} <span className="font-bold">{reveal.count}</span>.{" "}
        <span className={`inline-block font-semibold ${toneClass} ${wasBluff ? "animate-shake" : "animate-pop-in"}`}>
          {wasBluff ? "Bluff caught!" : "The bid was true!"}
        </span>{" "}
        {loser} {loser === "You" ? "lose" : "loses"} a die.
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {SEATS.map((seat) => (
          <div key={seat}>
            <p className={`mb-1 text-xs font-semibold ${SEAT_TEXT_CLASS[seat]}`}>{seatName(room, mySeat, seat)}</p>
            <DiceRow dice={reveal.dice[seat]} highlightFace={reveal.bid.face} />
          </div>
        ))}
      </div>
    </div>
  );
}

interface BidControlsProps {
  currentBid: BluffBid | null;
  totalDice: number;
  canPlay: boolean;
  onMove: (move: BluffDiceMove) => void;
}

/** Remounted (via key) whenever the bid changes, so it always starts at the smallest legal raise. */
function BidControls({ currentBid, totalDice, canPlay, onMove }: BidControlsProps) {
  const start = minimumBid(currentBid, totalDice);
  const [quantity, setQuantity] = useState(start?.quantity ?? totalDice);
  const [face, setFace] = useState(start?.face ?? 6);
  const draft: BluffBid = { quantity, face };
  const canBid = canPlay && start !== null && isHigherBid(draft, currentBid);

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <div className="flex items-center gap-3">
        <Button variant="secondary" disabled={!canPlay || quantity <= 1} onClick={() => setQuantity(quantity - 1)} aria-label="Fewer dice">
          −
        </Button>
        <span className="min-w-16 text-center text-2xl font-bold">{quantity} ×</span>
        <Button
          variant="secondary"
          disabled={!canPlay || quantity >= totalDice}
          onClick={() => setQuantity(quantity + 1)}
          aria-label="More dice"
        >
          +
        </Button>
      </div>
      <div className="flex gap-1">
        {BLUFF_FACES.map((value) => (
          <button
            key={value}
            type="button"
            disabled={!canPlay}
            onClick={() => setFace(value)}
            aria-label={`Face ${value}`}
            aria-pressed={face === value}
            className={`rounded-lg px-1 text-4xl leading-none transition enabled:active:scale-90 disabled:opacity-50 ${
              face === value ? "bg-accent/30 ring-2 ring-accent" : "hover:bg-surface-raised"
            }`}
          >
            {dieFace(value)}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Button disabled={!canBid} onClick={() => onMove({ action: "bid", quantity, face })}>
          Bid {bidText(draft)}
        </Button>
        {currentBid && (
          <Button variant="secondary" disabled={!canPlay} onClick={() => onMove({ action: "call" })}>
            🫵 Call bluff!
          </Button>
        )}
      </div>
      {canPlay && !canBid && start !== null && (
        <p className="text-xs text-muted">Raise it: more dice, or the same number of a higher face.</p>
      )}
    </div>
  );
}

export function BluffDiceBoard({ room, mySeat, isSending, privateView, onMove }: GameBoardProps<BluffDiceState>) {
  const { diceCounts, bid, bidderSeat, round, lastReveal } = room.state;
  const myDice = (privateView as BluffDicePrivateView | null)?.myDice ?? null;
  const canPlay = isMyTurn(room, mySeat) && !isSending;
  const totalDice = diceCounts[0] + diceCounts[1];
  const opponentSeat: Seat | null = mySeat === null ? null : mySeat === 0 ? 1 : 0;
  const isPlaying = room.status === "playing";

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="flex items-center justify-center gap-6 text-center">
        {SEATS.map((seat) => (
          <div key={seat} className="min-w-24">
            <div className={`text-3xl font-bold ${SEAT_TEXT_CLASS[seat]}`}>{diceCounts[seat]}</div>
            <div className="text-xs text-muted">{seatName(room, mySeat, seat)} · dice left</div>
          </div>
        ))}
      </div>

      {lastReveal && <RevealPanel key={round} room={room} mySeat={mySeat} reveal={lastReveal} />}

      {isPlaying && (
        <>
          <p className="text-sm text-muted">
            Round {round} · {totalDice} dice on the table
          </p>

          {opponentSeat !== null && (
            <div className="flex flex-col items-center gap-1">
              <p className="text-xs text-muted">{seatName(room, mySeat, opponentSeat)}&apos;s cup</p>
              <HiddenCup count={diceCounts[opponentSeat]} />
            </div>
          )}

          <div className="text-center">
            {bid && bidderSeat !== null ? (
              <p key={`${bid.quantity}-${bid.face}`} className="animate-pop-in text-lg">
                <span className={SEAT_TEXT_CLASS[bidderSeat]}>{seatName(room, mySeat, bidderSeat)}</span>{" "}
                {bidderSeat === mySeat ? "bid" : "bids"}: <span className="text-2xl font-bold">{bidText(bid)}</span>
              </p>
            ) : (
              <p className="text-muted">No bid yet this round.</p>
            )}
          </div>

          {mySeat !== null && (
            <div className="flex flex-col items-center gap-1">
              <p className="text-xs text-muted">Your cup (only you can see it)</p>
              {myDice ? <DiceRow key={round} dice={myDice} /> : <HiddenCup count={diceCounts[mySeat]} />}
            </div>
          )}

          {mySeat !== null && (
            <BidControls
              key={`${round}-${bid?.quantity ?? 0}-${bid?.face ?? 0}`}
              currentBid={bid}
              totalDice={totalDice}
              canPlay={canPlay}
              onMove={onMove}
            />
          )}
        </>
      )}

      <p className="max-w-md text-center text-xs text-muted">
        Bid how many dice on the whole table show a face. Each bid must go higher: more dice, or the same number of a
        higher face. Think it&apos;s a lie? Call bluff. Whoever is wrong loses a die. Lose them all and you&apos;re out.
      </p>
    </div>
  );
}
