"use client";

import { Button } from "@/components/ui/Button";
import { BOMB_MAX_ADD, BOMB_TARGET, type BombCountMove, type BombCountState } from "@/lib/games/bombCount";
import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import { isMyTurn, seatName } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";

const ADD_OPTIONS = Array.from({ length: BOMB_MAX_ADD }, (_, index) => index + 1);

export function BombCountBoard({ room, mySeat, isSending, onMove }: GameBoardProps<BombCountState>) {
  const { count, alive, lastAction } = room.state;
  const myTurn = isMyTurn(room, mySeat) && !isSending;
  const danger = count / BOMB_TARGET;

  let lastText = "";
  if (lastAction) {
    const who = seatName(room, mySeat, lastAction.seat);
    lastText = lastAction.exploded
      ? `💥 ${who} hit ${BOMB_TARGET} and ${lastAction.seat === mySeat ? "are" : "is"} out! Count starts again.`
      : `${who} added ${lastAction.added}.`;
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex flex-wrap justify-center gap-2">
        {alive.map((isAlive, seat) => (
          <span
            key={seat}
            className={
              "rounded-full border border-line px-3 py-1 text-sm " +
              (isAlive ? SEAT_TEXT_CLASS[seat] : "text-muted line-through opacity-60")
            }
          >
            {isAlive ? "💣" : "💀"} {seatName(room, mySeat, seat)}
          </span>
        ))}
      </div>

      <div className="flex flex-col items-center">
        <div
          key={`${room.version}-${count}`}
          className={
            "text-7xl font-extrabold tabular-nums " +
            (lastAction?.exploded ? "animate-blast text-danger " : "animate-bump ") +
            (danger >= 0.8 ? "text-danger" : danger >= 0.5 ? "text-warning" : "text-ink")
          }
        >
          {count}
        </div>
        <div className="text-xs text-muted">reach {BOMB_TARGET} and you&apos;re out</div>
      </div>

      {lastText && (
        <p key={room.version} className={`text-sm ${lastAction?.exploded ? "animate-shake font-semibold text-danger" : "animate-pop-in text-muted"}`}>
          {lastText}
        </p>
      )}

      {mySeat !== null && room.status === "playing" && alive[mySeat] && (
        <div className="flex gap-3">
          {ADD_OPTIONS.map((add) => {
            const move: BombCountMove = { add };
            return (
              <Button key={add} disabled={!myTurn} onClick={() => onMove(move)} className="min-w-16 text-lg">
                +{add}
                <span className="text-xs opacity-70">→ {count + add}</span>
              </Button>
            );
          })}
        </div>
      )}
      {mySeat !== null && room.status === "playing" && !alive[mySeat] && (
        <p className="text-sm text-muted">You&apos;re out this game. Watch who survives! 👀</p>
      )}
      <p className="text-center text-xs text-muted">
        Add 1, 2 or 3 to the count on your turn. Whoever reaches {BOMB_TARGET} is knocked out. Last one standing wins.
      </p>
    </div>
  );
}
