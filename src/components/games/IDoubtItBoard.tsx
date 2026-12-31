"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { CARD_RANK_LABELS } from "@/lib/games/cards";
import {
  MAX_CARDS_PER_PLAY,
  type IDoubtItMove,
  type IDoubtItPrivateView,
  type IDoubtItState,
} from "@/lib/games/iDoubtIt";
import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import type { Seat } from "@/lib/games/types";
import { isMyTurn, seatName, gameStateKey } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";
import { CardBack, PlayingCard } from "./PlayingCard";

function plural(rank: number, count: number): string {
  const label = CARD_RANK_LABELS[rank];
  return count === 1 ? `one ${label}` : `${count} ${label}s`;
}

export function IDoubtItBoard({ room, mySeat, isSending, privateView, onMove }: GameBoardProps<IDoubtItState>) {
  const { handSizes, pileSize, rankDue, turnSeat, lastClaim, lastReveal, pendingWinner } = room.state;
  const hand = (privateView as IDoubtItPrivateView | null)?.hand ?? [];
  const myTurn = isMyTurn(room, mySeat) && !isSending;
  const stateKey = gameStateKey(room.state);
  const [picked, setPicked] = useState<{ stateKey: string; cards: number[] }>({ stateKey: "", cards: [] });
  const chosen = picked.stateKey === stateKey ? picked.cards.filter((card) => hand.includes(card)) : [];
  const name = (seat: Seat) => seatName(room, mySeat, seat);
  const canPlay = myTurn && pendingWinner === null;

  function toggle(card: number) {
    const next = chosen.includes(card) ? chosen.filter((held) => held !== card) : [...chosen, card];
    if (next.length <= MAX_CARDS_PER_PLAY) {
      setPicked({ stateKey, cards: next });
    }
  }

  function send(move: IDoubtItMove) {
    setPicked({ stateKey: "", cards: [] });
    onMove(move);
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm">
        {handSizes.map((size, seat) => (
          <span
            key={seat}
            className={`${SEAT_TEXT_CLASS[seat]} ${seat === turnSeat && room.status === "playing" ? "font-bold underline" : ""}`}
          >
            {name(seat)}: {size} 🂠
          </span>
        ))}
      </div>

      <div className="flex items-center gap-5 rounded-2xl border border-line bg-emerald-950/40 px-6 py-4">
        <div className="flex flex-col items-center gap-1">
          <CardBack size="lg" label={String(pileSize)} />
          <span className="text-xs text-muted">Pile</span>
        </div>
        <div className="flex flex-col items-center text-center">
          <span className="text-xs text-muted">Next claim must be</span>
          <span key={rankDue} className="animate-pop-in text-4xl font-extrabold">
            {CARD_RANK_LABELS[rankDue]}s
          </span>
        </div>
      </div>

      {lastReveal && (
        <div key={room.version} className="animate-pop-in flex w-full max-w-xl flex-col items-center gap-2 rounded-xl border border-warning/50 bg-warning/10 p-3 text-center">
          <p className="text-sm font-semibold">
            {name(lastReveal.doubter)} doubted {name(lastReveal.claimer)}&apos;s {plural(lastReveal.rank, lastReveal.cards.length)}…
          </p>
          <div className="flex gap-1">
            {lastReveal.cards.map((card) => (
              <PlayingCard key={card} card={card} size="sm" className="animate-flip-in" />
            ))}
          </div>
          <p className={`text-sm font-bold ${lastReveal.wasLie ? "text-success" : "text-danger"}`}>
            {lastReveal.wasLie ? "Caught lying! 🤥" : "It was the truth! 😇"} {name(lastReveal.loser)} picked up {lastReveal.pileSize} cards.
          </p>
        </div>
      )}

      {lastClaim && (
        <p key={`claim-${room.version}`} className="animate-pop-in text-center text-base">
          <span className={`font-semibold ${SEAT_TEXT_CLASS[lastClaim.seat]}`}>{name(lastClaim.seat)}</span> says: &ldquo;
          {plural(lastClaim.rank, lastClaim.count)}&rdquo;
          {pendingWinner !== null && <span className="block text-sm font-bold text-warning">That was their last card!</span>}
        </p>
      )}

      {mySeat !== null && room.status === "playing" && (
        <div className="flex w-full flex-col items-center gap-2">
          {myTurn && (
            <div className="flex flex-wrap justify-center gap-2">
              {lastClaim && (
                <Button variant="secondary" onClick={() => send({ action: "doubt" })}>
                  🤨 I doubt it!
                </Button>
              )}
              {pendingWinner !== null ? (
                <Button onClick={() => send({ action: "accept" })}>Believe them ({name(pendingWinner)} wins)</Button>
              ) : (
                <Button disabled={chosen.length === 0} onClick={() => send({ action: "play", cards: chosen })}>
                  {chosen.length === 0 ? `Pick 1-${MAX_CARDS_PER_PLAY} cards` : `Play as ${plural(rankDue, chosen.length)}`}
                </Button>
              )}
            </div>
          )}
          <p className="text-xs font-semibold text-muted uppercase">
            Your hand{canPlay ? " · tap cards to play them face down (you can bluff!)" : ""}
          </p>
          <div className="flex max-w-xl flex-wrap justify-center gap-1.5">
            {hand.map((card) => (
              <PlayingCard
                key={card}
                card={card}
                isPlayable={canPlay}
                className={chosen.includes(card) ? "-translate-y-2 ring-4 ring-warning" : ""}
                onClick={() => toggle(card)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
