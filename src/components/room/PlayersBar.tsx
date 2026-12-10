import { SEAT_BORDER_CLASS, SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import type { Seat } from "@/lib/games/types";
import type { RoomPlayer } from "@/lib/rooms/types";

const SEATS: Seat[] = [0, 1];

interface PlayersBarProps {
  players: RoomPlayer[];
  mySeat: Seat | null;
  activeSeat: Seat | null;
}

export function PlayersBar({ players, mySeat, activeSeat }: PlayersBarProps) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:gap-3">
      {SEATS.map((seat) => {
        const player = players[seat];
        const isActive = activeSeat === seat;

        return (
          <div
            key={seat}
            className={
              "rounded-xl border-2 bg-surface-raised px-3 py-1.5 transition sm:py-2 " +
              (isActive ? SEAT_BORDER_CLASS[seat] : "border-transparent")
            }
          >
            <div className={`text-[11px] font-semibold uppercase sm:text-xs ${SEAT_TEXT_CLASS[seat]}`}>
              {seat === 0 ? "Host" : "Guest"}
              {seat === mySeat && " · You"}
            </div>
            <div className="truncate text-sm font-semibold sm:text-base">{player ? player.name : <span className="text-muted">Empty seat</span>}</div>
          </div>
        );
      })}
    </div>
  );
}
