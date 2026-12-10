"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { LAST_STICK_START_ROWS, type LastStickMove, type LastStickState } from "@/lib/games/lastStick";
import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import type { GameBoardProps } from "./gameBoardProps";

interface Selection {
  row: number;
  count: number;
}

export function LastStickBoard({ room, mySeat, isSending, onMove }: GameBoardProps<LastStickState>) {
  const { rows, turnSeat, lastTake } = room.state;
  const isMyTurn = room.status === "playing" && mySeat !== null && turnSeat === mySeat;
  const [selection, setSelection] = useState<Selection | null>(null);

  // Forget a selection that no longer fits (the board changed under it).
  const validSelection =
    isMyTurn && selection && selection.count <= rows[selection.row] ? selection : null;

  function nameOf(seat: number): string {
    return seat === mySeat ? "You" : (room.players[seat]?.name ?? "Opponent");
  }

  function take() {
    if (!validSelection) {
      return;
    }
    const move: LastStickMove = validSelection;
    setSelection(null);
    onMove(move);
  }

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="flex flex-col items-center gap-3">
        {rows.map((sticksLeft, row) => (
          <div key={row} className="flex min-h-14 items-center justify-center gap-0.5 sm:gap-1">
            {Array.from({ length: LAST_STICK_START_ROWS[row] }, (_, position) => {
              const isTaken = position >= sticksLeft;
              // Clicking a stick selects it and every stick to its right in that row.
              const countFromHere = sticksLeft - position;
              const isSelected = validSelection?.row === row && position >= sticksLeft - validSelection.count && !isTaken;
              const canSelect = isMyTurn && !isTaken && !isSending;

              return (
                <button
                  key={position}
                  type="button"
                  aria-label={`Row ${row + 1}, stick ${position + 1}`}
                  disabled={!canSelect}
                  onClick={() => setSelection({ row, count: countFromHere })}
                  // The button is wider than the stick so it is easy to tap on a phone.
                  className={`group flex h-16 w-9 items-center justify-center ${canSelect ? "cursor-pointer" : "cursor-default"}`}
                >
                  <span
                    className={
                      "h-14 w-3 rounded-full transition " +
                      (isTaken
                        ? "bg-line/20"
                        : isSelected
                          ? "-translate-y-2 bg-warning"
                          : `bg-amber-200 ${canSelect ? "group-hover:bg-accent" : ""}`)
                    }
                  />
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {isMyTurn && (
        <Button disabled={!validSelection || isSending} onClick={take}>
          {validSelection ? `Take ${validSelection.count} stick${validSelection.count === 1 ? "" : "s"}` : "Tap a stick to pick"}
        </Button>
      )}

      {lastTake && (
        <p className="text-sm text-muted">
          <span className={SEAT_TEXT_CLASS[lastTake.seat]}>{nameOf(lastTake.seat)}</span> took {lastTake.count} from row{" "}
          {lastTake.row + 1}.
        </p>
      )}
      <p className="text-xs text-muted">Take any number of sticks from one row. Whoever takes the last stick loses.</p>
    </div>
  );
}
