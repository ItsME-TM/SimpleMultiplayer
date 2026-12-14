"use client";

import { Button } from "@/components/ui/Button";
import {
  LADDERS,
  SNAKES,
  SNAKES_FINAL_SQUARE,
  type SnakesAndLaddersMove,
  type SnakesAndLaddersState,
} from "@/lib/games/snakesAndLadders";
import { SEAT_BACKGROUND_CLASS, SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import { isMyTurn, seatName } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";

const SIDE = 10;
const DIE_FACES = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];

/** Squares in display order: 100 at the top-left, snaking back and forth down to 1. */
const DISPLAY_SQUARES: number[] = Array.from({ length: SIDE }, (_, rowFromTop) => {
  const rowFromBottom = SIDE - 1 - rowFromTop;
  const row = Array.from({ length: SIDE }, (_, column) => rowFromBottom * SIDE + column + 1);
  return rowFromBottom % 2 === 0 ? row : row.reverse();
}).flat();

export function SnakesAndLaddersBoard({ room, mySeat, isSending, onMove, pendingMove }: GameBoardProps<SnakesAndLaddersState>) {
  const { positions, lastRoll } = room.state;
  const seats = positions.map((_, seat) => seat);
  const myTurn = isMyTurn(room, mySeat) && !isSending;
  const roll: SnakesAndLaddersMove = { action: "roll" };
  const isRolling = pendingMove !== null && pendingMove !== undefined;

  let lastText = "";
  if (lastRoll) {
    const who = seatName(room, mySeat, lastRoll.seat);
    lastText = `${who} rolled ${lastRoll.roll}`;
    if (LADDERS[lastRoll.landed]) {
      lastText += ` and climbed a ladder to ${lastRoll.final}! 🪜`;
    } else if (SNAKES[lastRoll.landed]) {
      lastText += ` and slid down a snake to ${lastRoll.final}. 🐍`;
    } else {
      lastText += ` to ${lastRoll.final}.`;
    }
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex flex-wrap justify-center gap-x-6 gap-y-1 text-sm">
        {seats.map((seat) => (
          <span key={seat} className={SEAT_TEXT_CLASS[seat]}>
            {seatName(room, mySeat, seat)}: {positions[seat] === 0 ? "start" : positions[seat]}
          </span>
        ))}
      </div>
      <div className="grid w-full max-w-md grid-cols-10 gap-0.5 rounded-xl border border-line bg-line p-0.5">
        {DISPLAY_SQUARES.map((square) => {
          const ladderTo = LADDERS[square];
          const snakeTo = SNAKES[square];
          return (
            <div
              key={square}
              className={
                "relative flex aspect-square flex-col items-center justify-center rounded-sm text-[9px] leading-tight sm:text-[10px] " +
                (ladderTo ? "bg-emerald-800/70" : snakeTo ? "bg-red-900/70" : square % 2 === 0 ? "bg-surface-raised" : "bg-surface") +
                (lastRoll && square === lastRoll.final ? " ring-2 ring-warning ring-inset" : "")
              }
              title={ladderTo ? `Ladder to ${ladderTo}` : snakeTo ? `Snake to ${snakeTo}` : undefined}
            >
              <span className="text-muted">{square === SNAKES_FINAL_SQUARE ? "🏁" : square}</span>
              {ladderTo && <span>🪜{ladderTo}</span>}
              {snakeTo && <span>🐍{snakeTo}</span>}
              <span className="absolute bottom-0.5 flex gap-0.5">
                {seats.filter((seat) => positions[seat] === square).map((seat) => (
                  <span
                    // Keyed by square so the token pops in where it lands.
                    key={`${seat}-${square}`}
                    className={`h-2.5 w-2.5 animate-pop-in rounded-full border border-black/40 shadow sm:h-3 sm:w-3 ${SEAT_BACKGROUND_CLASS[seat]}`}
                  />
                ))}
              </span>
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-4">
        {isRolling ? (
          <span className="animate-tumble inline-block text-5xl">🎲</span>
        ) : (
          <span key={room.version} className="animate-dice-roll inline-block text-5xl">
            {lastRoll ? DIE_FACES[lastRoll.roll - 1] : "🎲"}
          </span>
        )}
        {mySeat !== null && room.status === "playing" && (
          <Button disabled={!myTurn} onClick={() => onMove(roll)}>
            Roll the dice
          </Button>
        )}
      </div>
      {isRolling ? (
        <p className="text-sm text-muted">Rolling…</p>
      ) : (
        lastText && (
          <p key={room.version} className="animate-pop-in text-sm text-muted">
            {lastText}
          </p>
        )
      )}
      <p className="text-xs text-muted">Land exactly on 100 to win. Rolling past it bounces you back.</p>
    </div>
  );
}
