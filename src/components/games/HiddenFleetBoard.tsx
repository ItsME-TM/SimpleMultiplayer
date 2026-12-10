"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import {
  FLEET_CELL_COUNT,
  FLEET_GRID_SIZE,
  FLEET_SHIP_LENGTHS,
  randomFleet,
  shipCells,
  type HiddenFleetMove,
  type HiddenFleetPrivateView,
  type HiddenFleetState,
  type ShipCells,
  type ShotMark,
} from "@/lib/games/hiddenFleet";
import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import type { Seat } from "@/lib/games/types";
import type { GameBoardProps } from "./gameBoardProps";

const NO_SHOTS: ShotMark[] = Array<ShotMark>(FLEET_CELL_COUNT).fill(null);

interface WatersProps {
  title: string;
  titleSeat: Seat;
  ships: ShipCells[];
  shots: ShotMark[];
  sunk: ShipCells[];
  lastShotCell: number | null;
  /** Set only when the player can fire at this grid right now. */
  onFire?: (cell: number) => void;
}

function Waters({ title, titleSeat, ships, shots, sunk, lastShotCell, onFire }: WatersProps) {
  const shipCellSet = new Set(ships.flat());
  const sunkCellSet = new Set(sunk.flat());

  return (
    <div className="flex w-full max-w-xs flex-col gap-1.5">
      <div className={`text-xs font-semibold uppercase ${SEAT_TEXT_CLASS[titleSeat]}`}>{title}</div>
      <div
        className="grid gap-0.5 rounded-xl border border-line bg-sky-950/60 p-1"
        style={{ gridTemplateColumns: `repeat(${FLEET_GRID_SIZE}, minmax(0, 1fr))` }}
      >
        {shots.map((shot, cell) => {
          const hasShip = shipCellSet.has(cell);
          const isSunk = sunkCellSet.has(cell);
          const canFire = onFire !== undefined && shot === null;

          return (
            <button
              key={cell}
              type="button"
              aria-label={`Row ${Math.floor(cell / FLEET_GRID_SIZE) + 1}, column ${(cell % FLEET_GRID_SIZE) + 1}`}
              disabled={!canFire}
              onClick={() => onFire?.(cell)}
              className={
                "flex aspect-square items-center justify-center rounded-sm text-xs sm:text-sm " +
                (isSunk ? "bg-danger/50 " : hasShip ? "bg-muted/60 " : "bg-sky-900/40 ") +
                (cell === lastShotCell ? "ring-2 ring-warning " : "") +
                (canFire ? "cursor-pointer hover:bg-accent/60" : "cursor-default")
              }
            >
              {shot === "hit" && <span className="animate-pop-in">💥</span>}
              {shot === "miss" && <span className="animate-pop-in text-muted">•</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function HiddenFleetBoard({ room, mySeat, isSending, privateView, onMove }: GameBoardProps<HiddenFleetState>) {
  const { phase, ready, turnSeat, shots, sunk, lastShot, revealedFleets } = room.state;
  const [draftFleet, setDraftFleet] = useState(() => randomFleet());
  const myShips = (privateView as HiddenFleetPrivateView | null)?.myShips ?? null;
  const isPlaying = room.status === "playing" && mySeat !== null;

  function nameOf(seat: Seat): string {
    return seat === mySeat ? "Your" : `${room.players[seat]?.name ?? "Opponent"}'s`;
  }

  function lastShotAt(shooter: Seat): number | null {
    return lastShot?.seat === shooter ? lastShot.cell : null;
  }

  // Step 1: hide your fleet.
  if (isPlaying && phase === "placing" && !ready[mySeat]) {
    const draftCells = draftFleet.map((ship) => shipCells(ship) ?? []);
    const placeMove: HiddenFleetMove = { type: "place", ships: draftFleet };

    return (
      <div className="flex flex-col items-center gap-4">
        <Waters title="Your fleet" titleSeat={mySeat} ships={draftCells} shots={NO_SHOTS} sunk={[]} lastShotCell={null} />
        <div className="flex gap-2">
          <Button variant="secondary" disabled={isSending} onClick={() => setDraftFleet(randomFleet())}>
            Shuffle 🔀
          </Button>
          <Button disabled={isSending} onClick={() => onMove(placeMove)}>
            Ready ⚓
          </Button>
        </div>
        <p className="text-xs text-muted">
          Your ships (lengths {FLEET_SHIP_LENGTHS.join(", ")}) are hidden from your friend. Shuffle until you like it.
        </p>
      </div>
    );
  }

  // Spectators, and everyone once the game is over, see both grids from the outside.
  if (mySeat === null) {
    return (
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start sm:justify-center">
        {([0, 1] as Seat[]).map((seat) => {
          const shooter: Seat = seat === 0 ? 1 : 0;
          return (
            <Waters
              key={seat}
              title={`${nameOf(seat)} waters`}
              titleSeat={seat}
              ships={revealedFleets?.[seat] ?? sunk[shooter]}
              shots={shots[shooter]}
              sunk={sunk[shooter]}
              lastShotCell={lastShotAt(shooter)}
            />
          );
        })}
      </div>
    );
  }

  const opponentSeat: Seat = mySeat === 0 ? 1 : 0;
  const canFire = isPlaying && phase === "battle" && turnSeat === mySeat && !isSending;
  const fire = (cell: number) => onMove({ type: "fire", cell } satisfies HiddenFleetMove);

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex w-full flex-col items-center gap-4 sm:flex-row sm:items-start sm:justify-center">
        <Waters
          title={`${nameOf(opponentSeat)} waters ${canFire ? "· fire!" : ""}`}
          titleSeat={opponentSeat}
          ships={revealedFleets?.[opponentSeat] ?? sunk[mySeat]}
          shots={shots[mySeat]}
          sunk={sunk[mySeat]}
          lastShotCell={lastShotAt(mySeat)}
          onFire={canFire ? fire : undefined}
        />
        <Waters
          title="Your fleet"
          titleSeat={mySeat}
          ships={myShips ?? revealedFleets?.[mySeat] ?? []}
          shots={shots[opponentSeat]}
          sunk={sunk[opponentSeat]}
          lastShotCell={lastShotAt(opponentSeat)}
        />
      </div>
      <p className="text-xs text-muted">
        Ships sunk: you {sunk[mySeat].length}/{FLEET_SHIP_LENGTHS.length} · them {sunk[opponentSeat].length}/
        {FLEET_SHIP_LENGTHS.length}
      </p>
    </div>
  );
}
