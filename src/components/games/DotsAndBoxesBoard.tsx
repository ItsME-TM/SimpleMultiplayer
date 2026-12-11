"use client";

import type { ReactNode } from "react";
import {
  boxIndex,
  DOTS_BOX_COLUMNS,
  DOTS_BOX_ROWS,
  horizontalLineIndex,
  verticalLineIndex,
  type DotsAndBoxesMove,
  type DotsAndBoxesState,
  type LineOrientation,
} from "@/lib/games/dotsAndBoxes";
import { SEAT_BACKGROUND_CLASS } from "@/lib/games/seatStyles";
import type { GameBoardProps } from "./gameBoardProps";
import { ScoreBar } from "./ScoreBar";

const DOT_SIZE = "14px";
/** Grid tracks alternate dot, gap, dot, gap, ... dot. */
const GRID_TEMPLATE = (count: number) =>
  Array.from({ length: count * 2 + 1 }, (_, index) => (index % 2 === 0 ? DOT_SIZE : "1fr")).join(" ");

export function DotsAndBoxesBoard({ room, mySeat, isSending, onMove }: GameBoardProps<DotsAndBoxesState>) {
  const { horizontalLines, verticalLines, boxes, scores, turnSeat, lastLine } = room.state;
  const isMyTurn = room.status === "playing" && mySeat !== null && turnSeat === mySeat;

  function renderLine(orientation: LineOrientation, index: number, key: string): ReactNode {
    const owner = orientation === "h" ? horizontalLines[index] : verticalLines[index];
    const canPlay = isMyTurn && owner === null && !isSending;
    const isLast = lastLine?.orientation === orientation && lastLine.index === index;
    const move: DotsAndBoxesMove = { orientation, index };

    return (
      <button
        key={key}
        type="button"
        aria-label={`Draw ${orientation === "h" ? "horizontal" : "vertical"} line ${index + 1}`}
        disabled={!canPlay}
        onClick={() => onMove(move)}
        className={
          // The visible line is thin, so an invisible ::before strip widens the tap area to about 40px.
          "group relative z-10 flex h-full w-full items-center justify-center before:absolute before:content-[''] " +
          (orientation === "h" ? "before:inset-x-0 before:-inset-y-3.5 " : "before:inset-y-0 before:-inset-x-3.5 ") +
          (canPlay ? "cursor-pointer" : "cursor-default")
        }
      >
        <span
          className={
            "rounded-full transition " +
            (orientation === "h" ? "h-2 w-full " : "h-full w-2 ") +
            (owner !== null
              ? `${SEAT_BACKGROUND_CLASS[owner]} ${isLast ? "animate-draw-line ring-2 ring-warning" : ""}`
              : canPlay
                ? "bg-line/40 group-hover:bg-accent group-active:bg-accent group-active:scale-y-150"
                : "bg-line/20")
          }
        />
      </button>
    );
  }

  const cells: ReactNode[] = [];
  for (let gridRow = 0; gridRow <= DOTS_BOX_ROWS * 2; gridRow++) {
    for (let gridColumn = 0; gridColumn <= DOTS_BOX_COLUMNS * 2; gridColumn++) {
      const key = `${gridRow}-${gridColumn}`;
      const row = Math.floor(gridRow / 2);
      const column = Math.floor(gridColumn / 2);
      const isDotRow = gridRow % 2 === 0;
      const isDotColumn = gridColumn % 2 === 0;

      if (isDotRow && isDotColumn) {
        cells.push(<span key={key} className="h-full w-full rounded-full bg-ink" />);
      } else if (isDotRow) {
        cells.push(renderLine("h", horizontalLineIndex(row, column), key));
      } else if (isDotColumn) {
        cells.push(renderLine("v", verticalLineIndex(row, column), key));
      } else {
        const owner = boxes[boxIndex(row, column)];
        cells.push(
          <span key={key} className="flex aspect-square items-center justify-center p-1">
            {owner !== null && (
              <span className={`animate-pop-in h-full w-full rounded-lg opacity-60 ${SEAT_BACKGROUND_CLASS[owner]}`} />
            )}
          </span>,
        );
      }
    }
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <ScoreBar room={room} mySeat={mySeat} scores={scores} label="boxes" />
      <div
        className="grid w-full max-w-sm"
        style={{ gridTemplateColumns: GRID_TEMPLATE(DOTS_BOX_COLUMNS), gridTemplateRows: GRID_TEMPLATE(DOTS_BOX_ROWS) }}
      >
        {cells}
      </div>
      <p className="text-xs text-muted">Close a box to claim it and go again.</p>
    </div>
  );
}
