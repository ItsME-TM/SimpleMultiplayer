import { AvatarBadge } from "@/components/account/AvatarBadge";
import { describeEnding } from "@/lib/games/status";
import { shownSeries } from "@/lib/games/shared";
import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import type { BaseGameState, Seat } from "@/lib/games/types";
import type { Room } from "@/lib/rooms/types";

/** Big result card shown when a game ends: who won, how, and the match score so far. */
export function GameOverCard({ room, mySeat }: { room: Room<BaseGameState>; mySeat: Seat | null }) {
  const { result } = room.state;
  const winner = result.status === "win" && result.winnerSeat !== null ? room.players[result.winnerSeat] : undefined;
  const isMe = result.winnerSeat !== null && result.winnerSeat === mySeat;
  const ending = describeEnding(room, mySeat);
  const series = shownSeries(room.state, room.players.length);
  const gamesPlayed = series ? series.wins.reduce((sum, wins) => sum + wins, 0) + series.draws : 0;

  return (
    <div className="animate-pop-in flex flex-col items-center gap-2 rounded-2xl border-2 border-warning/60 bg-warning/10 px-4 py-3 text-center">
      {winner && result.winnerSeat !== null ? (
        <div className="flex items-center gap-2">
          <AvatarBadge avatarId={winner.avatar} size="sm" />
          <span className="text-xl font-extrabold">
            {isMe ? "You win!" : <span className={SEAT_TEXT_CLASS[result.winnerSeat]}>{winner.name} wins!</span>} 🏆
          </span>
        </div>
      ) : (
        <span className="text-xl font-extrabold">It&apos;s a draw 🤝</span>
      )}
      {ending && <p className="text-sm text-muted">{ending}</p>}
      {series && gamesPlayed > 1 && (
        <p className="flex flex-wrap justify-center gap-x-3 text-sm">
          <span className="text-muted">Match after {gamesPlayed} games:</span>
          {room.players.map((player, seat) => (
            <span key={player.id} className={`font-bold ${SEAT_TEXT_CLASS[seat]}`}>
              {seat === mySeat ? "You" : player.name} {series.wins[seat] ?? 0}
            </span>
          ))}
          {series.draws > 0 && <span className="text-muted">Draws {series.draws}</span>}
        </p>
      )}
    </div>
  );
}
