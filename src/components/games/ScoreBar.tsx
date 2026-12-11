import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import type { Seat } from "@/lib/games/types";
import type { Room } from "@/lib/rooms/types";

interface ScoreBarProps {
  room: Room;
  mySeat: Seat | null;
  /** One score per seat. */
  scores: readonly number[];
  label: string;
}

/** Big score numbers for every player, used by games that count points. */
export function ScoreBar({ room, mySeat, scores, label }: ScoreBarProps) {
  const isCrowded = scores.length > 2;
  return (
    <div className={`flex flex-wrap items-center justify-center text-center ${isCrowded ? "gap-x-4 gap-y-2" : "gap-6"}`}>
      {scores.map((score, seat) => (
        <div key={seat} className={isCrowded ? "min-w-16" : "min-w-24"}>
          <div className={`font-bold ${isCrowded ? "text-2xl" : "text-3xl"} ${SEAT_TEXT_CLASS[seat]}`}>{score}</div>
          <div className="text-xs text-muted">
            {seat === mySeat ? "You" : (room.players[seat]?.name ?? "Opponent")} · {label}
          </div>
        </div>
      ))}
    </div>
  );
}
