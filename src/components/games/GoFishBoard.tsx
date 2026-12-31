"use client";

import { useState } from "react";
import { CARD_RANK_LABELS, rankOf } from "@/lib/games/cards";
import type { GoFishMove, GoFishPrivateView, GoFishState } from "@/lib/games/goFish";
import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import type { Seat } from "@/lib/games/types";
import { isMyTurn, PRESS_CLASS, seatName, gameStateKey } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";
import { CardBack, PlayingCard } from "./PlayingCard";

function rankName(rank: number, count = 2): string {
  return count === 1 ? CARD_RANK_LABELS[rank] : `${CARD_RANK_LABELS[rank]}s`;
}

export function GoFishBoard({ room, mySeat, isSending, privateView, onMove }: GameBoardProps<GoFishState>) {
  const { handSizes, deckSize, books, turnSeat, lastAction } = room.state;
  const hand = (privateView as GoFishPrivateView | null)?.hand ?? [];
  const myTurn = isMyTurn(room, mySeat) && !isSending;
  const stateKey = gameStateKey(room.state);
  const [rankPick, setRankPick] = useState<{ stateKey: string; rank: number } | null>(null);
  const chosenRank = rankPick?.stateKey === stateKey ? rankPick.rank : null;
  const name = (seat: Seat) => seatName(room, mySeat, seat);
  const myRanks = [...new Set(hand.map(rankOf))];
  const others = handSizes.map((_, seat) => seat).filter((seat) => seat !== mySeat);
  // With one opponent there is nobody else to pick, so a rank tap asks right away.
  const onlyTarget = others.length === 1 ? others[0] : null;

  function ask(target: Seat, rank: number) {
    const move: GoFishMove = { target, rank };
    setRankPick(null);
    onMove(move);
  }

  function pickRank(rank: number) {
    if (onlyTarget !== null && handSizes[onlyTarget] > 0) {
      ask(onlyTarget, rank);
      return;
    }
    setRankPick({ stateKey, rank });
  }

  let lastText = "";
  if (lastAction) {
    const asker = name(lastAction.asker);
    const target = name(lastAction.target);
    lastText =
      lastAction.got > 0
        ? `${asker} asked ${target} for ${rankName(lastAction.rank)} and got ${lastAction.got}! 🎣`
        : `${asker} asked ${target} for ${rankName(lastAction.rank)}. Go fish! 🐟${lastAction.luckyDraw ? " …and fished one up! 🍀" : ""}`;
    if (lastAction.newBooks.length > 0) {
      lastText += ` Book of ${lastAction.newBooks.map((rank) => rankName(rank)).join(", ")}! 📚`;
    }
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="grid w-full max-w-xl grid-cols-2 gap-2 sm:grid-cols-3">
        {handSizes.map((size, seat) => {
          const canTarget = myTurn && chosenRank !== null && seat !== mySeat && size > 0;
          return (
            <button
              key={seat}
              type="button"
              disabled={!canTarget}
              onClick={() => chosenRank !== null && ask(seat, chosenRank)}
              className={
                "flex flex-col items-start gap-0.5 rounded-xl border-2 bg-surface-raised px-3 py-2 text-left transition " +
                (canTarget ? `animate-pulse cursor-pointer border-accent ${PRESS_CLASS} ` : "border-line ") +
                (seat === turnSeat && room.status === "playing" ? "ring-2 ring-warning" : "")
              }
            >
              <span className={`text-sm font-semibold ${SEAT_TEXT_CLASS[seat]}`}>{name(seat)}</span>
              <span className="text-xs text-muted">
                {size} cards · {books[seat].length} 📚
              </span>
              {books[seat].length > 0 && (
                <span className="text-xs">{books[seat].map((rank) => CARD_RANK_LABELS[rank]).join(" ")}</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-3">
        <CardBack size="lg" label={String(deckSize)} />
        <span className="text-sm text-muted">The pond</span>
      </div>

      {lastText && (
        <p key={room.version} className="animate-pop-in max-w-xl text-center text-sm">
          {lastText}
        </p>
      )}

      {mySeat !== null && room.status === "playing" && (
        <div className="flex w-full flex-col items-center gap-2">
          {myTurn && (
            <p className="text-sm font-semibold text-accent">
              {chosenRank === null
                ? "Tap a card to choose which rank to ask for."
                : `Now tap a player to ask for ${rankName(chosenRank)}.`}
            </p>
          )}
          <div className="flex max-w-xl flex-wrap justify-center gap-1.5">
            {hand.map((card) => (
              <PlayingCard
                key={card}
                card={card}
                isPlayable={myTurn && myRanks.includes(rankOf(card))}
                className={chosenRank === rankOf(card) ? "-translate-y-2 ring-4 ring-warning" : ""}
                onClick={() => pickRank(rankOf(card))}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
