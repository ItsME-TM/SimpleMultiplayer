import { AvatarBadge } from "@/components/account/AvatarBadge";
import type { SeatEmotes } from "@/hooks/useRoomEmotes";
import { SEAT_BORDER_CLASS, SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import type { Seat } from "@/lib/games/types";
import type { RoomPlayer } from "@/lib/rooms/types";
import { getStoreItem } from "@/lib/store/catalog";

interface PlayersBarProps {
  /** Players in seat order (or every room member, in the lobby). */
  players: RoomPlayer[];
  /** How many cards to show; seats past `players.length` show as empty. */
  seatCount: number;
  mySeat: Seat | null;
  activeSeat: Seat | null;
  /** The room's host (first member), labelled "Host". */
  hostId: string | undefined;
  /** Latest emote per seat (index into `players`). */
  emotes?: SeatEmotes;
  /** Games won per seat in this match (across rematches), or null before the first game ends. */
  seriesWins?: number[] | null;
}

function gridClass(seatCount: number): string {
  if (seatCount <= 2) {
    return "grid-cols-2";
  }
  if (seatCount === 3) {
    return "grid-cols-3";
  }
  return "grid-cols-2 sm:grid-cols-4";
}

function seatLabel(player: RoomPlayer | undefined, seat: Seat, seatCount: number, hostId: string | undefined): string {
  if (player && player.id === hostId) {
    return "Host";
  }
  return seatCount === 2 ? "Guest" : `Player ${seat + 1}`;
}

export function PlayersBar({ players, seatCount, mySeat, activeSeat, hostId, emotes = {}, seriesWins = null }: PlayersBarProps) {
  const seats = Array.from({ length: Math.max(seatCount, players.length) }, (_, seat) => seat);
  const isCompact = seats.length > 2;

  return (
    <div className={`grid gap-2 sm:gap-3 ${gridClass(seats.length)}`}>
      {seats.map((seat) => {
        const player = players[seat];
        const isActive = activeSeat === seat;
        const shown = emotes[seat];
        const emote = shown ? getStoreItem(shown.emoteId) : undefined;

        return (
          <div
            key={seat}
            className={
              "relative flex min-w-0 items-center gap-2 rounded-xl border-2 bg-surface-raised px-2.5 py-1.5 transition sm:gap-2.5 sm:px-3 sm:py-2 " +
              (isActive ? SEAT_BORDER_CLASS[seat] : "border-transparent")
            }
          >
            {player && (
              // Three or more cards share a phone-width row, so avatars show from tablet size up.
              <span className={isCompact ? "hidden shrink-0 sm:block" : "shrink-0"}>
                <AvatarBadge avatarId={player.avatar} size="sm" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <div className={`truncate text-[11px] font-semibold uppercase sm:text-xs ${SEAT_TEXT_CLASS[seat]}`}>
                {seatLabel(player, seat, seats.length, hostId)}
                {seat === mySeat && " · You"}
              </div>
              <div className="truncate text-sm font-semibold sm:text-base">
                {player ? player.name : <span className="text-muted">Empty seat</span>}
              </div>
            </div>

            {seriesWins && player && (
              <span
                key={seriesWins[seat]}
                title="Games won in this match"
                className="animate-pop-in shrink-0 rounded-lg bg-page/60 px-1.5 py-0.5 text-sm font-bold tabular-nums sm:text-base"
              >
                🏆{seriesWins[seat] ?? 0}
              </span>
            )}

            {emote && shown && (
              <div
                key={shown.key}
                role="status"
                aria-label={`${player?.name ?? "Player"}: ${emote.detail}`}
                className={
                  "animate-emote-pop pointer-events-none absolute -top-14 z-10 flex items-center gap-1.5 rounded-2xl " +
                  "border border-line bg-page px-3 py-1.5 whitespace-nowrap shadow-xl " +
                  (seat % 2 === 0 ? "left-2" : "right-2")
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
