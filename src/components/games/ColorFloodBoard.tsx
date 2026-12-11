"use client";

import {
  allowedColors,
  COLOR_FLOOD_CORNERS,
  COLOR_FLOOD_SIZE,
  countOwned,
  type ColorFloodMove,
  type ColorFloodState,
} from "@/lib/games/colorFlood";
import { SEAT_BORDER_CLASS } from "@/lib/games/seatStyles";
import { isMyTurn } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";
import { ScoreBar } from "./ScoreBar";

const PALETTE = ["bg-red-500", "bg-orange-400", "bg-yellow-300", "bg-green-500", "bg-blue-500", "bg-purple-500"];

export function ColorFloodBoard({ room, mySeat, isSending, onMove }: GameBoardProps<ColorFloodState>) {
  const { colors, owners, playerColors } = room.state;
  const myTurn = isMyTurn(room, mySeat) && !isSending;
  const allowed = allowedColors(playerColors);
  const total = COLOR_FLOOD_SIZE * COLOR_FLOOD_SIZE;

  return (
    <div className="flex flex-col items-center gap-4">
      <ScoreBar room={room} mySeat={mySeat} scores={[countOwned(owners, 0), countOwned(owners, 1)]} label={`of ${total} squares`} />
      <div
        className="grid w-full max-w-md overflow-hidden rounded-xl border border-line"
        style={{ gridTemplateColumns: `repeat(${COLOR_FLOOD_SIZE}, minmax(0, 1fr))` }}
      >
        {colors.map((color, index) => {
          const owner = owners[index];
          const isCorner = COLOR_FLOOD_CORNERS.includes(index);
          return (
            <div
              key={index}
              className={
                `flex aspect-square items-center justify-center text-xs transition-colors duration-300 ${PALETTE[color]} ` +
                (owner === null ? "opacity-80" : "")
              }
            >
              {isCorner && owner !== null && "🏠"}
              {!isCorner && owner !== null && <span className="h-1.5 w-1.5 animate-pop-in rounded-full bg-black/40" />}
            </div>
          );
        })}
      </div>
      {mySeat !== null && room.status === "playing" && (
        <div className="flex gap-2">
          {PALETTE.map((paletteClass, color) => {
            const canPick = myTurn && allowed.includes(color);
            const move: ColorFloodMove = { color };
            const heldBy = playerColors.indexOf(color);
            return (
              <button
                key={color}
                type="button"
                aria-label={`Color ${color + 1}`}
                disabled={!canPick}
                onClick={() => onMove(move)}
                className={
                  `h-11 w-11 rounded-full border-4 transition ${paletteClass} ` +
                  (heldBy === 0 || heldBy === 1 ? `${SEAT_BORDER_CLASS[heldBy]} opacity-40 ` : "border-transparent ") +
                  (canPick ? "cursor-pointer hover:scale-110 active:scale-90" : "cursor-not-allowed")
                }
              />
            );
          })}
        </div>
      )}
      <p className="text-xs text-muted">
        You start in a corner (🏠: top-left for the host, bottom-right for the guest; dotted squares are owned). Pick a
        color to repaint your area and soak up every touching square of that color. You can&apos;t pick either player&apos;s
        current color. Own more than half to win.
      </p>
    </div>
  );
}
