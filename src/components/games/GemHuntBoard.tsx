"use client";

import { GEM_HUNT_SIZE, GEMS_TO_WIN, type GemHuntMove, type GemHuntState } from "@/lib/games/gemHunt";
import { SEAT_BACKGROUND_CLASS } from "@/lib/games/seatStyles";
import { cellButtonClass, isMyTurn } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";
import { ScoreBar } from "./ScoreBar";

const NUMBER_COLORS = ["", "text-sky-300", "text-emerald-300", "text-amber-300", "text-orange-400", "text-red-400", "text-pink-400", "text-purple-300", "text-white"];

export function GemHuntBoard({ room, mySeat, isSending, onMove, pendingMove }: GameBoardProps<GemHuntState>) {
  const { cells, gemsFound, lastDig } = room.state;
  const myTurn = isMyTurn(room, mySeat) && !isSending;
  // The square being dug while the server checks it for a gem.
  const diggingCell = (pendingMove as GemHuntMove | null | undefined)?.cell ?? null;

  return (
    <div className="flex flex-col items-center gap-4">
      <ScoreBar room={room} mySeat={mySeat} scores={gemsFound} label={`gems (need ${GEMS_TO_WIN})`} />
      <div
        className="grid w-full max-w-md gap-0.5 rounded-xl border border-line bg-line p-0.5"
        style={{ gridTemplateColumns: `repeat(${GEM_HUNT_SIZE}, minmax(0, 1fr))` }}
      >
        {cells.map((cell, index) => {
          const canPlay = myTurn && cell === null;
          const move: GemHuntMove = { cell: index };
          return (
            <button
              key={index}
              type="button"
              aria-label={`Square ${index + 1}`}
              disabled={!canPlay}
              onClick={() => onMove(move)}
              className={
                `${cellButtonClass(canPlay)} rounded-sm text-lg font-bold ` +
                (cell === null ? "bg-amber-800" : cell.kind === "gem" ? `${SEAT_BACKGROUND_CLASS[cell.foundBy]}` : "bg-surface") +
                (index === lastDig ? " ring-2 ring-inset ring-warning" : "") +
                (index === diggingCell ? " animate-pending ring-2 ring-inset ring-accent" : "")
              }
            >
              {index === diggingCell && cell === null && <span aria-hidden>⛏️</span>}
              {cell?.kind === "gem" && <span className={index === lastDig ? "inline-block animate-blast" : ""}>💎</span>}
              {cell?.kind === "dirt" && index === lastDig && (
                <span aria-hidden className="animate-splash pointer-events-none absolute inset-0 rounded-full border-2 border-amber-600" />
              )}
              {cell?.kind === "dirt" && cell.nearby > 0 && <span className={NUMBER_COLORS[cell.nearby]}>{cell.nearby}</span>}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-muted">
        Dig a square. Numbers count gems in the 8 squares around it. Find a gem and you dig again. First to {GEMS_TO_WIN} gems
        wins.
      </p>
    </div>
  );
}
