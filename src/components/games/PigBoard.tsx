"use client";

import { Button } from "@/components/ui/Button";
import { PIG_BUST_FACE, type PigMove, type PigState } from "@/lib/games/pig";
import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import { isMyTurn, seatName } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";
import { ScoreBar } from "./ScoreBar";

const DIE_FACES = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];

export function PigBoard({ room, mySeat, isSending, onMove, pendingMove }: GameBoardProps<PigState>) {
  const { scores, turnTotal, lastAction, target, turnSeat } = room.state;
  const myTurn = isMyTurn(room, mySeat) && !isSending;
  const roll: PigMove = { action: "roll" };
  const hold: PigMove = { action: "hold" };
  const isRolling = (pendingMove as PigMove | null)?.action === "roll";

  let lastText = "";
  if (lastAction) {
    const who = seatName(room, mySeat, lastAction.seat);
    if (lastAction.kind === "hold") {
      lastText = `${who} banked ${lastAction.points} points.`;
    } else if (lastAction.roll === PIG_BUST_FACE) {
      lastText = `${who} rolled a 1 and lost ${lastAction.points} points!`;
    } else {
      lastText = `${who} rolled a ${lastAction.roll}.`;
    }
  }

  return (
    <div className="flex flex-col items-center gap-5">
      <ScoreBar room={room} mySeat={mySeat} scores={scores} label={`banked of ${target}`} />
      <div className="flex flex-col items-center gap-1">
        {isRolling ? (
          <div className="animate-tumble text-8xl leading-none">🎲</div>
        ) : (
          <div
            key={room.version}
            className={
              "text-8xl leading-none " +
              (lastAction?.kind === "hold" ? "animate-bump " : "animate-dice-roll ") +
              (lastAction?.roll === PIG_BUST_FACE ? "text-danger" : "")
            }
          >
            {lastAction?.roll ? DIE_FACES[lastAction.roll - 1] : "🎲"}
          </div>
        )}
        {isRolling ? (
          <p className="text-sm text-muted">Rolling…</p>
        ) : lastText && (
          <p
            key={room.version}
            className={`text-sm ${lastAction?.roll === PIG_BUST_FACE ? "animate-shake font-semibold text-danger" : "animate-pop-in text-muted"}`}
          >
            {lastText}
          </p>
        )}
      </div>
      {room.status === "playing" && (
        <p className="text-lg">
          <span className={SEAT_TEXT_CLASS[turnSeat]}>{seatName(room, mySeat, turnSeat)}</span> this turn:{" "}
          <span key={turnTotal} className="inline-block animate-bump font-bold">
            {turnTotal}
          </span>
        </p>
      )}
      {mySeat !== null && room.status === "playing" && (
        <div className="flex gap-3">
          <Button disabled={!myTurn} onClick={() => onMove(roll)}>
            🎲 Roll
          </Button>
          <Button variant="secondary" disabled={!myTurn || turnTotal === 0} onClick={() => onMove(hold)}>
            🏦 Hold
          </Button>
        </div>
      )}
      <p className="text-xs text-muted">Roll as often as you like to build up points, then hold to bank them. Roll a 1 and you lose this turn&apos;s points.</p>
    </div>
  );
}
