"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { CARD_SUITS, cardLabel, isRedSuit, rankOf } from "@/lib/games/cards";
import {
  canPlayCard,
  EIGHT_RANK,
  type CrazyEightsMove,
  type CrazyEightsPrivateView,
  type CrazyEightsState,
} from "@/lib/games/crazyEights";
import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import { isMyTurn, PRESS_CLASS, seatName } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";
import { CardBack, PlayingCard } from "./PlayingCard";

export function CrazyEightsBoard({ room, mySeat, isSending, privateView, onMove }: GameBoardProps<CrazyEightsState>) {
  const state = room.state;
  const { topCard, activeSuit, handSizes, drawPileSize, discardSize, turnSeat, hasDrawn, lastAction } = state;
  const nothingToDraw = drawPileSize + discardSize === 0;
  const hand = (privateView as CrazyEightsPrivateView | null)?.hand ?? [];
  const myTurn = isMyTurn(room, mySeat) && !isSending;
  const [pendingEight, setPendingEight] = useState<number | null>(null);
  const playable = hand.filter((card) => canPlayCard(card, state));
  const canDraw = myTurn && !hasDrawn && !nothingToDraw;
  const canPass = myTurn && (hasDrawn || nothingToDraw);

  function play(card: number) {
    if (rankOf(card) === EIGHT_RANK) {
      setPendingEight(card);
      return;
    }
    const move: CrazyEightsMove = { action: "play", card };
    onMove(move);
  }

  function playEight(suit: number) {
    if (pendingEight === null) {
      return;
    }
    const move: CrazyEightsMove = { action: "play", card: pendingEight, suit };
    setPendingEight(null);
    onMove(move);
  }

  let lastText = "";
  if (lastAction) {
    const who = seatName(room, mySeat, lastAction.seat);
    if (lastAction.kind === "draw") {
      lastText = `${who} drew a card.`;
    } else if (lastAction.kind === "pass") {
      lastText = `${who} passed.`;
    } else if (lastAction.card !== null) {
      lastText =
        lastAction.suit !== null
          ? `${who} played ${cardLabel(lastAction.card)} and named ${CARD_SUITS[lastAction.suit]}!`
          : `${who} played ${cardLabel(lastAction.card)}.`;
    }
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm">
        {handSizes.map((size, seat) => (
          <span
            key={seat}
            className={`${SEAT_TEXT_CLASS[seat]} ${seat === turnSeat && room.status === "playing" ? "font-bold underline" : ""}`}
          >
            {seatName(room, mySeat, seat)}: {size} 🂠{size === 1 && room.status === "playing" ? " · last card!" : ""}
          </span>
        ))}
      </div>

      <div className="flex items-center gap-6 rounded-2xl border border-line bg-emerald-950/40 px-6 py-4">
        <div className="flex flex-col items-center gap-1">
          <CardBack size="lg" label={String(drawPileSize)} />
          <span className="text-xs text-muted">Draw pile</span>
        </div>
        <div className="flex flex-col items-center gap-1">
          <PlayingCard key={topCard} card={topCard} size="lg" className="animate-flip-in" />
          <span className="text-xs text-muted">
            Follow{" "}
            <span className={`text-base font-bold ${isRedSuit(activeSuit) ? "text-red-400" : "text-ink"}`}>
              {CARD_SUITS[activeSuit]}
            </span>
          </span>
        </div>
      </div>

      {lastText && (
        <p key={room.version} className="animate-pop-in text-sm text-muted">
          {lastText}
        </p>
      )}

      {pendingEight !== null && (
        <div className="animate-pop-in flex items-center gap-2 rounded-xl border border-accent bg-surface-raised p-2">
          <span className="text-sm text-muted">Name a suit:</span>
          {CARD_SUITS.map((icon, suit) => (
            <button
              key={suit}
              type="button"
              onClick={() => playEight(suit)}
              className={`flex h-12 w-12 items-center justify-center rounded-lg bg-white text-3xl ${isRedSuit(suit) ? "text-red-600" : "text-slate-900"} ${PRESS_CLASS}`}
            >
              {icon}
            </button>
          ))}
          <button type="button" onClick={() => setPendingEight(null)} className="px-2 text-xs text-muted underline">
            Cancel
          </button>
        </div>
      )}

      {mySeat !== null && room.status === "playing" && (
        <div className="flex w-full flex-col items-center gap-2">
          <p className="text-xs font-semibold text-muted uppercase">Your hand</p>
          <div className="flex max-w-xl flex-wrap justify-center gap-1.5">
            {hand.map((card) => {
              const canPlay = myTurn && playable.includes(card) && pendingEight === null;
              return (
                <PlayingCard
                  key={card}
                  card={card}
                  isPlayable={canPlay}
                  isDimmed={myTurn && !playable.includes(card)}
                  onClick={() => play(card)}
                />
              );
            })}
          </div>
          {myTurn && (
            <div className="flex gap-2">
              <Button variant="secondary" disabled={!canDraw} onClick={() => onMove({ action: "draw" } satisfies CrazyEightsMove)}>
                Draw a card
              </Button>
              {canPass && (
                <Button variant="secondary" onClick={() => onMove({ action: "pass" } satisfies CrazyEightsMove)}>
                  Pass
                </Button>
              )}
            </div>
          )}
          {myTurn && playable.length === 0 && canDraw && (
            <p className="text-xs text-muted">Nothing fits. Draw a card.</p>
          )}
        </div>
      )}
    </div>
  );
}
