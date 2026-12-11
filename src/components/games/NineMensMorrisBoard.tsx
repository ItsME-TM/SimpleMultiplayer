"use client";

import { useState } from "react";
import {
  legalDestinations,
  MILL_LINES,
  MILL_POINTS,
  removablePoints,
  type NineMensMorrisMove,
  type NineMensMorrisState,
} from "@/lib/games/nineMensMorris";
import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import type { Seat } from "@/lib/games/types";
import { isMyTurn, seatName } from "./boardHelpers";
import { usePreviousBoard } from "./feedback";
import type { GameBoardProps } from "./gameBoardProps";

const GRID = 6;
const PADDING = 0.6;
const SEAT_FILL: Record<Seat, string> = { 0: "var(--color-seat-0)", 1: "var(--color-seat-1)" };
const SEATS: Seat[] = [0, 1];

export function NineMensMorrisBoard({ room, mySeat, isSending, onMove }: GameBoardProps<NineMensMorrisState>) {
  const { points, inHand, mustRemove, lastMove } = room.state;
  const myTurn = isMyTurn(room, mySeat) && !isSending && mySeat !== null;
  const [selected, setSelected] = useState<number | null>(null);
  const previousPoints = usePreviousBoard(points);
  const opponent: Seat = mySeat === 0 ? 1 : 0;

  const isPlacing = myTurn && !mustRemove && mySeat !== null && inHand[mySeat] > 0;
  const isMoving = myTurn && !mustRemove && mySeat !== null && inHand[mySeat] === 0;
  const removable = myTurn && mustRemove ? removablePoints(points, opponent) : [];
  const validSelected = isMoving && selected !== null && points[selected] === mySeat ? selected : null;
  const destinations = validSelected !== null && mySeat !== null ? legalDestinations(room.state, mySeat, validSelected) : [];

  function clickable(point: number): boolean {
    if (!myTurn || mySeat === null) {
      return false;
    }
    if (mustRemove) {
      return removable.includes(point);
    }
    if (isPlacing) {
      return points[point] === null;
    }
    return destinations.includes(point) || (points[point] === mySeat && legalDestinations(room.state, mySeat, point).length > 0);
  }

  function handleClick(point: number) {
    let move: NineMensMorrisMove | null = null;
    if (mustRemove) {
      move = { action: "remove", point };
    } else if (isPlacing) {
      move = { action: "place", point };
    } else if (validSelected !== null && destinations.includes(point)) {
      move = { action: "move", from: validSelected, to: point };
    } else {
      setSelected(point);
      return;
    }
    setSelected(null);
    onMove(move);
  }

  let hint = "";
  if (myTurn) {
    hint = mustRemove ? "Mill! Tap an enemy piece to remove it." : isPlacing ? "Tap an empty point to place a piece." : "Tap your piece, then where it goes.";
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex gap-6 text-sm">
        {SEATS.map((seat) => (
          <span key={seat} className={SEAT_TEXT_CLASS[seat]}>
            {seatName(room, mySeat, seat)}: {inHand[seat]} to place · {points.filter((point) => point === seat).length} on board
          </span>
        ))}
      </div>
      <svg viewBox={`${-PADDING} ${-PADDING} ${GRID + PADDING * 2} ${GRID + PADDING * 2}`} className="w-full max-w-md rounded-2xl bg-amber-900/30">
        {MILL_LINES.map(([a, , c]) => (
          <line
            key={`${a}-${c}`}
            x1={MILL_POINTS[a][0]}
            y1={MILL_POINTS[a][1]}
            x2={MILL_POINTS[c][0]}
            y2={MILL_POINTS[c][1]}
            stroke="var(--color-line)"
            strokeWidth={0.08}
          />
        ))}
        {MILL_POINTS.map(([x, y], point) => {
          const owner = points[point];
          const canClick = clickable(point);
          const isLast = lastMove?.to === point;
          const removedOwner =
            owner === null && previousPoints?.[point] != null && lastMove?.from !== point ? previousPoints[point] : null;
          return (
            <g key={point} onClick={canClick ? () => handleClick(point) : undefined} className={canClick ? "cursor-pointer" : ""}>
              {removedOwner !== null && (
                <circle cx={x} cy={y} r={0.3} fill={SEAT_FILL[removedOwner]} className="svg-piece animate-capture-out" />
              )}
              <circle cx={x} cy={y} r={0.4} fill="transparent" />
              {owner === null ? (
                <circle cx={x} cy={y} r={canClick ? 0.18 : 0.12} fill={destinations.includes(point) ? "var(--color-warning)" : "var(--color-muted)"} />
              ) : (
                <circle
                  key={`${owner}-${isLast}`}
                  cx={x}
                  cy={y}
                  r={0.3}
                  fill={SEAT_FILL[owner]}
                  className={`svg-piece transition-transform ${isLast ? "animate-pop-in" : ""} ${point === validSelected ? "scale-125" : ""} ${removable.includes(point) ? "animate-pulse" : ""}`}
                  stroke={point === validSelected || removable.includes(point) || isLast ? "var(--color-warning)" : "rgb(0 0 0 / 0.4)"}
                  strokeWidth={point === validSelected || removable.includes(point) ? 0.1 : 0.05}
                />
              )}
            </g>
          );
        })}
      </svg>
      {hint && <p className="text-sm text-success">{hint}</p>}
      <p className="text-xs text-muted">
        Place all 9 pieces, then slide them along the lines. Three in a line is a mill: remove an enemy piece. With 3 left
        you can fly anywhere. Drop below 3 or get stuck and you lose.
      </p>
    </div>
  );
}
