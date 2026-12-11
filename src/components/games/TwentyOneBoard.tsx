"use client";

import { Button } from "@/components/ui/Button";
import { SEAT_BORDER_CLASS, SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import {
  handTotal,
  TWENTY_ONE_TARGET,
  type PlayingCard,
  type TwentyOneMove,
  type TwentyOnePrivateView,
  type TwentyOneState,
} from "@/lib/games/twentyOne";
import type { Seat } from "@/lib/games/types";
import { isMyTurn, seatName } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";

const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const SUITS = ["♠", "♥", "♦", "♣"];
const SEATS: Seat[] = [0, 1];

function Card({ card }: { card: PlayingCard }) {
  const suit = Math.floor(card / 13);
  const isRed = suit === 1 || suit === 2;
  return (
    <span
      className={
        "animate-flip-in flex h-20 w-14 flex-col justify-between rounded-lg border border-black/20 bg-white p-1 text-lg font-bold shadow " +
        (isRed ? "text-red-600" : "text-slate-900")
      }
    >
      <span>{RANKS[card % 13]}</span>
      <span className="self-end text-2xl leading-none">{SUITS[suit]}</span>
    </span>
  );
}

function HiddenCard() {
  return (
    <span className="flex h-20 w-14 items-center justify-center rounded-lg border-2 border-white/20 bg-gradient-to-br from-indigo-700 to-sky-800 text-2xl shadow">
      ?
    </span>
  );
}

export function TwentyOneBoard({ room, mySeat, isSending, privateView, onMove }: GameBoardProps<TwentyOneState>) {
  const { hands, standing, holeCards } = room.state;
  const myHole = (privateView as TwentyOnePrivateView | null)?.holeCard ?? null;
  const isOver = room.status === "finished";
  /** The hole card this viewer may see for a seat: their own, or everyone's once the game ends. */
  function visibleHole(seat: Seat): PlayingCard | null {
    return holeCards?.[seat] ?? (seat === mySeat ? myHole : null);
  }
  // Games started before hole cards existed have every card face up.
  const hasHoles = holeCards !== undefined;
  const myTurn = isMyTurn(room, mySeat) && !isSending;
  const hit: TwentyOneMove = { action: "hit" };
  const stand: TwentyOneMove = { action: "stand" };
  // Show your own hand at the bottom.
  const seatsInOrder = mySeat === 0 ? [...SEATS].reverse() : SEATS;

  return (
    <div className="flex flex-col items-center gap-4">
      {seatsInOrder.map((seat) => {
        const hole = visibleHole(seat);
        const isHidden = hasHoles && hole === null;
        const total = handTotal(hole === null ? hands[seat] : [hole, ...hands[seat]]);
        const isBust = total > TWENTY_ONE_TARGET;
        return (
          <div key={seat} className={`w-full max-w-md rounded-2xl border-2 bg-emerald-900/40 p-3 ${SEAT_BORDER_CLASS[seat]}`}>
            <div className="mb-2 flex justify-between text-sm">
              <span className={SEAT_TEXT_CLASS[seat]}>{seatName(room, mySeat, seat)}</span>
              <span key={`${isBust}`} className={isBust ? "inline-block animate-shake font-bold text-danger" : "font-bold"}>
                {isHidden ? `${total} + ?` : total}
                {seat === mySeat && !isOver && hasHoles ? " (only you see the hidden card)" : ""}
                {isBust ? " · bust!" : standing[seat] ? " · standing" : ""}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {hasHoles &&
                (hole === null ? (
                  <HiddenCard />
                ) : (
                  <span className={seat === mySeat && !isOver ? "opacity-80 ring-2 ring-warning rounded-lg" : ""}>
                    <Card card={hole} />
                  </span>
                ))}
              {hands[seat].map((card) => (
                <Card key={card} card={card} />
              ))}
            </div>
          </div>
        );
      })}
      {mySeat !== null && room.status === "playing" && (
        <div className="flex gap-3">
          <Button disabled={!myTurn} onClick={() => onMove(hit)}>
            Hit
          </Button>
          <Button variant="secondary" disabled={!myTurn} onClick={() => onMove(stand)}>
            Stand
          </Button>
        </div>
      )}
      <p className="text-xs text-muted">
        Your first card is face down: only you see it. Take turns drawing (hit) or stopping (stand). Go over 21 and you
        lose. When both stand, cards are revealed and the higher total wins. Aces count 1 or 11.
      </p>
    </div>
  );
}
