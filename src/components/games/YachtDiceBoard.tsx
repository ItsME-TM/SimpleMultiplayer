"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import {
  scoreFor,
  sheetTotal,
  upperTotal,
  YACHT_CATEGORIES,
  YACHT_CATEGORY_LABELS,
  YACHT_ROLLS_PER_TURN,
  YACHT_UPPER,
  YACHT_UPPER_BONUS,
  YACHT_UPPER_BONUS_AT,
  type YachtCategory,
  type YachtDiceMove,
  type YachtDiceState,
} from "@/lib/games/yachtDice";
import { isMyTurn, PRESS_CLASS, seatName, gameStateKey } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";

const DIE_FACES = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];

export function YachtDiceBoard({ room, mySeat, isSending, onMove, pendingMove }: GameBoardProps<YachtDiceState>) {
  const { sheets, dice, rollsLeft, turnSeat, lastAction } = room.state;
  const myTurn = isMyTurn(room, mySeat) && !isSending;
  // While a roll is on its way, the dice being rolled tumble until the server sends the faces.
  const rolling = pendingMove as YachtDiceMove | null | undefined;
  const rollingHeld = rolling?.action === "roll" ? rolling.held : null;
  const hasRolled = rollsLeft < YACHT_ROLLS_PER_TURN;
  // Which dice to keep is a local choice until the next roll; it resets when the dice change.
  const stateKey = gameStateKey(room.state);
  const [heldState, setHeldState] = useState<{ stateKey: string; held: boolean[] }>({ stateKey: "", held: [] });
  const held = heldState.stateKey === stateKey ? heldState.held : room.state.held;

  function toggle(index: number) {
    const next = [...held];
    next[index] = !next[index];
    setHeldState({ stateKey, held: next });
  }

  function roll() {
    const move: YachtDiceMove = { action: "roll", held: hasRolled ? held : dice.map(() => false) };
    onMove(move);
  }

  function score(category: YachtCategory) {
    const move: YachtDiceMove = { action: "score", category };
    onMove(move);
  }

  const canRoll = myTurn && rollsLeft > 0 && !(hasRolled && held.every(Boolean));
  const roller = seatName(room, mySeat, turnSeat);

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Dice tray */}
      <div className="flex flex-col items-center gap-2">
        <div className="flex gap-2">
          {dice.map((face, index) => {
            const isHeld = hasRolled && held[index];
            const isTumbling = rollingHeld !== null && !rollingHeld[index];
            const canToggle = myTurn && hasRolled && rollsLeft > 0;
            return (
              <button
                key={`${index}-${stateKey}`}
                type="button"
                disabled={!canToggle}
                onClick={() => toggle(index)}
                aria-pressed={isHeld}
                aria-label={face ? `Die showing ${face}${isHeld ? ", kept" : ""}` : "Die not rolled"}
                className={
                  "flex h-14 w-14 items-center justify-center rounded-xl border-2 text-5xl leading-none transition sm:h-16 sm:w-16 sm:text-6xl " +
                  (face === 0 ? "border-dashed border-line text-muted/40 " : "bg-ink text-page ") +
                  (isHeld ? "-translate-y-1 border-warning shadow-lg shadow-warning/30 " : "border-transparent ") +
                  (isTumbling ? "animate-tumble " : face !== 0 && !room.state.held[index] && hasRolled ? "animate-dice-roll " : "") +
                  (canToggle ? `cursor-pointer ${PRESS_CLASS}` : "cursor-default")
                }
              >
                {isTumbling ? "🎲" : face === 0 ? "?" : DIE_FACES[face]}
              </button>
            );
          })}
        </div>
        {room.status === "playing" && (
          <p className="text-xs text-muted">
            {rollingHeld
              ? "Rolling…"
              : myTurn
              ? hasRolled
                ? rollsLeft > 0
                  ? "Tap dice to keep them, then roll again, or pick a box below."
                  : "No rolls left. Pick a box to score."
                : "Roll the dice to start your turn."
              : `${roller} is rolling… (${rollsLeft} ${rollsLeft === 1 ? "roll" : "rolls"} left)`}
          </p>
        )}
        {mySeat !== null && room.status === "playing" && (
          <Button disabled={!canRoll} onClick={roll}>
            🎲 {hasRolled ? "Roll again" : "Roll"} ({rollsLeft} left)
          </Button>
        )}
      </div>

      {lastAction && (
        <p key={room.version} className="animate-pop-in text-sm text-muted">
          {seatName(room, mySeat, lastAction.seat)} scored {lastAction.points} in {YACHT_CATEGORY_LABELS[lastAction.category].name}.
        </p>
      )}

      {/* Score sheet */}
      <div className="w-full max-w-xl overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-surface-raised">
              <th className="px-2 py-1 text-left font-semibold">Box</th>
              {sheets.map((_, seat) => (
                <th
                  key={seat}
                  className={`max-w-16 truncate px-1 py-1 text-center ${SEAT_TEXT_CLASS[seat]} ${seat === turnSeat && room.status === "playing" ? "underline" : ""}`}
                >
                  {seatName(room, mySeat, seat)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {YACHT_CATEGORIES.map((category) => (
              <tr key={category} className={category === "threeKind" ? "border-t-2 border-line" : "border-t border-line/40"}>
                <td className="px-2 py-1">
                  <span className="font-medium">{YACHT_CATEGORY_LABELS[category].name}</span>
                  <span className="ml-1 hidden text-xs text-muted sm:inline">{YACHT_CATEGORY_LABELS[category].hint}</span>
                </td>
                {sheets.map((sheet, seat) => {
                  const value = sheet[category];
                  const isMine = seat === mySeat;
                  const canScore = isMine && myTurn && hasRolled && value === null;
                  if (canScore) {
                    const preview = scoreFor(category, dice);
                    return (
                      <td key={seat} className="px-1 py-0.5 text-center">
                        <button
                          type="button"
                          onClick={() => score(category)}
                          className={
                            `w-full rounded-md border px-1 py-0.5 font-bold ${PRESS_CLASS} ` +
                            (preview > 0 ? "border-accent text-accent hover:bg-accent/20" : "border-line text-muted hover:bg-line/40")
                          }
                        >
                          {preview}
                        </button>
                      </td>
                    );
                  }
                  const isNew = lastAction?.seat === seat && lastAction.category === category;
                  return (
                    <td key={seat} className={`px-1 py-1 text-center ${isNew ? "animate-pop-in font-bold text-warning" : ""}`}>
                      {value ?? <span className="text-muted/40">·</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr className="border-t-2 border-line text-xs text-muted">
              <td className="px-2 py-1">
                Bonus ({YACHT_UPPER_BONUS_AT}+ in top six → +{YACHT_UPPER_BONUS})
              </td>
              {sheets.map((sheet, seat) => {
                const upper = upperTotal(sheet);
                const upperDone = YACHT_UPPER.every((category) => sheet[category] !== null);
                return (
                  <td key={seat} className="px-1 py-1 text-center">
                    {upper >= YACHT_UPPER_BONUS_AT ? `+${YACHT_UPPER_BONUS}` : upperDone ? "0" : `${upper}/${YACHT_UPPER_BONUS_AT}`}
                  </td>
                );
              })}
            </tr>
            <tr className="border-t-2 border-line bg-surface-raised font-bold">
              <td className="px-2 py-1">Total</td>
              {sheets.map((sheet, seat) => (
                <td key={seat} className={`px-1 py-1 text-center ${SEAT_TEXT_CLASS[seat]}`}>
                  {sheetTotal(sheet)}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
