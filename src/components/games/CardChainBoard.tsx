"use client";

import { Button } from "@/components/ui/Button";
import {
  cardRank,
  cardSuit,
  isPlayable,
  SUITS,
  type CardChainMove,
  type CardChainPrivateView,
  type CardChainState,
} from "@/lib/games/cardChain";
import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import { isMyTurn, PRESS_CLASS, seatName } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";

const RANK_LABELS = ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const RANKS = Array.from({ length: 13 }, (_, index) => index + 1);

function suitColor(suit: number): string {
  return suit === 1 || suit === 2 ? "text-red-400" : "text-ink";
}

function cardLabel(card: number): string {
  return `${RANK_LABELS[cardRank(card)]}${SUITS[cardSuit(card)]}`;
}

export function CardChainBoard({ room, mySeat, isSending, privateView, onMove }: GameBoardProps<CardChainState>) {
  const { rows, handSizes, lastAction, turnSeat } = room.state;
  const hand = (privateView as CardChainPrivateView | null)?.hand ?? [];
  const myTurn = isMyTurn(room, mySeat) && !isSending;
  const playable = hand.filter((card) => isPlayable(card, rows));
  const pass: CardChainMove = { action: "pass" };

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm">
        {handSizes.map((size, seat) => (
          <span key={seat} className={`${SEAT_TEXT_CLASS[seat]} ${seat === turnSeat && room.status === "playing" ? "font-bold underline" : ""}`}>
            {seatName(room, mySeat, seat)}: {size} 🂠
          </span>
        ))}
      </div>

      {/* The table: one row per suit, ace to king. */}
      <div className="flex w-full max-w-xl flex-col gap-1 rounded-2xl border border-line bg-emerald-950/40 p-2">
        {SUITS.map((suitIcon, suit) => {
          const row = rows[suit];
          return (
            <div key={suit} className="grid grid-cols-[1.25rem_repeat(13,minmax(0,1fr))] items-center gap-0.5">
              <span className={`text-center ${suitColor(suit)}`}>{suitIcon}</span>
              {RANKS.map((rank) => {
                const isOnTable = row !== null && rank >= row.low && rank <= row.high;
                const card = suit * 13 + rank - 1;
                const isLast = lastAction?.card === card;
                return (
                  <span
                    key={rank}
                    className={
                      "flex aspect-[3/4] items-center justify-center rounded-sm text-[10px] font-bold sm:text-xs " +
                      (isOnTable
                        ? `bg-ink/90 ${suit === 1 || suit === 2 ? "text-red-600" : "text-page"} ${isLast ? "animate-pop-in ring-2 ring-warning" : ""}`
                        : rank === 7
                          ? "border border-dashed border-line text-muted/60"
                          : "bg-page/30 text-transparent")
                    }
                  >
                    {RANK_LABELS[rank]}
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>

      {lastAction && (
        <p key={room.version} className="animate-pop-in text-sm text-muted">
          {seatName(room, mySeat, lastAction.seat)} {lastAction.card === null ? "passed." : `played ${cardLabel(lastAction.card)}.`}
        </p>
      )}

      {mySeat !== null && room.status === "playing" && (
        <div className="flex w-full flex-col items-center gap-2">
          <p className="text-xs font-semibold text-muted uppercase">Your hand</p>
          <div className="flex max-w-xl flex-wrap justify-center gap-1.5">
            {hand.map((card) => {
              const canPlay = myTurn && playable.includes(card);
              const move: CardChainMove = { action: "play", card };
              return (
                <button
                  key={card}
                  type="button"
                  disabled={!canPlay}
                  onClick={() => onMove(move)}
                  className={
                    "flex h-14 w-10 flex-col items-center justify-center rounded-lg border-2 bg-ink font-bold transition " +
                    (suitColor(cardSuit(card)) === "text-red-400" ? "text-red-600 " : "text-page ") +
                    (canPlay ? `border-accent shadow-lg shadow-accent/30 hover:-translate-y-1 ${PRESS_CLASS}` : "border-transparent opacity-60")
                  }
                >
                  <span className="text-sm leading-none">{RANK_LABELS[cardRank(card)]}</span>
                  <span className="text-base leading-none">{SUITS[cardSuit(card)]}</span>
                </button>
              );
            })}
          </div>
          {myTurn && playable.length === 0 && (
            <Button variant="secondary" onClick={() => onMove(pass)}>
              No card fits · Pass
            </Button>
          )}
        </div>
      )}
      <p className="text-center text-xs text-muted">
        Start a row with a 7, or play the next card up or down on a row. Can&apos;t play? Pass. First to empty their hand
        wins.
      </p>
    </div>
  );
}
