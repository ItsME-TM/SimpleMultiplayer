import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import type { Seat } from "@/lib/games/types";
import type { Room } from "@/lib/rooms/types";

const SEATS: Seat[] = [0, 1];

interface ScoreBarProps {
  room: Room;
  mySeat: Seat | null;
  scores: [number, number];
  label: string;
}

/** Big score numbers for both players, used by games that count points. */
export function ScoreBar({ room, mySeat, scores, label }: ScoreBarProps) {
  return (
    <div className="flex items-center justify-center gap-6 text-center">
      {SEATS.map((seat) => (
        <div key={seat} className="min-w-24">
          <div className={`text-3xl font-bold ${SEAT_TEXT_CLASS[seat]}`}>{scores[seat]}</div>
          <div className="text-xs text-muted">
            {seat === mySeat ? "You" : (room.players[seat]?.name ?? "Opponent")} · {label}
          </div>
        </div>
      ))}
    </div>
  );
}
