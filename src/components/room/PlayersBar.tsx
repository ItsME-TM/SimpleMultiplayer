import { AvatarBadge } from "@/components/account/AvatarBadge";
import type { SeatEmotes } from "@/hooks/useRoomEmotes";
import { SEAT_BORDER_CLASS, SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import type { Seat } from "@/lib/games/types";
import type { RoomPlayer } from "@/lib/rooms/types";
import { getStoreItem } from "@/lib/store/catalog";

const SEATS: Seat[] = [0, 1];

interface PlayersBarProps {
  players: RoomPlayer[];
  mySeat: Seat | null;
  activeSeat: Seat | null;
  emotes?: SeatEmotes;
}

export function PlayersBar({ players, mySeat, activeSeat, emotes = {} }: PlayersBarProps) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {SEATS.map((seat) => {
        const player = players[seat];
        const isActive = activeSeat === seat;
        const shown = emotes[seat];
        const emote = shown ? getStoreItem(shown.emoteId) : undefined;

        return (
          <div
            key={seat}
            className={
              "relative flex items-center gap-2.5 rounded-xl border-2 bg-surface-raised px-3 py-2 transition " +
              (isActive ? SEAT_BORDER_CLASS[seat] : "border-transparent")
            }
          >
            {player && <AvatarBadge avatarId={player.avatar} size="sm" />}
            <div className="min-w-0">
              <div className={`text-xs font-semibold uppercase ${SEAT_TEXT_CLASS[seat]}`}>
                {seat === 0 ? "Host" : "Guest"}
                {seat === mySeat && " · You"}
              </div>
              <div className="truncate font-semibold">
                {player ? player.name : <span className="text-muted">Empty seat</span>}
              </div>
            </div>

            {emote && shown && (
              <div
                key={shown.key}
                role="status"
                aria-label={`${player?.name ?? "Player"}: ${emote.detail}`}
                className={
                  "animate-emote-pop pointer-events-none absolute -top-14 z-10 flex items-center gap-1.5 rounded-2xl " +
                  "border border-line bg-page px-3 py-1.5 whitespace-nowrap shadow-xl " +
                  (seat === 0 ? "left-2" : "right-2")
                }
              >
                <span className="text-3xl">{emote.icon}</span>
                <span className="text-sm font-bold">{emote.detail}</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
