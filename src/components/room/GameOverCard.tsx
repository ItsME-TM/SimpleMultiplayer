import { AvatarBadge } from "@/components/account/AvatarBadge";
import { describeEnding } from "@/lib/games/status";
import { shownSeries, winnersOf } from "@/lib/games/shared";
import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import type { BaseGameState, Seat } from "@/lib/games/types";
import type { Room } from "@/lib/rooms/types";

/** Big result card shown when a game ends: who won, how, and the match score so far. */
export function GameOverCard({ room, mySeat }: { room: Room<BaseGameState>; mySeat: Seat | null }) {
  const { result } = room.state;
  const winners = winnersOf(result);
  const winner = winners.length === 1 ? room.players[winners[0]] : undefined;
  const isMe = mySeat !== null && winners.includes(mySeat);
  const ending = describeEnding(room, mySeat);
  const series = shownSeries(room.state, room.players.length);
  const gamesPlayed = series ? series.wins.reduce((sum, wins) => sum + wins, 0) + series.draws : 0;
  const nameOf = (seat: Seat) => (seat === mySeat ? "You" : (room.players[seat]?.name ?? "Player"));

  let headline;
  if (winners.length === 0) {
    headline = <span className="text-xl font-extrabold">It&apos;s a draw 🤝</span>;
  } else if (result.winnerLabel) {
    headline = (
      <span className="text-xl font-extrabold">
        {result.winnerLabel} win{isMe ? "s: that's you!" : "s!"} 🏆
      </span>
    );
  } else {
    headline = (
      <div className="flex items-center gap-2">
        {winner && <AvatarBadge avatarId={winner.avatar} size="sm" />}
        <span className="text-xl font-extrabold">
          {isMe ? "You win!" : <span className={SEAT_TEXT_CLASS[winners[0]]}>{nameOf(winners[0])} wins!</span>} 🏆
        </span>
      </div>
    );
  }

  return (
    <div className="animate-pop-in flex flex-col items-center gap-2 rounded-2xl border-2 border-warning/60 bg-warning/10 px-4 py-3 text-center">
      {headline}
      {result.winnerLabel && winners.length > 0 && (
        <p className="text-sm">
          {winners.map((seat) => (
            <span key={seat} className={`mr-2 font-semibold ${SEAT_TEXT_CLASS[seat]}`}>
              {nameOf(seat)}
            </span>
          ))}
        </p>
      )}
      {ending && <p className="text-sm text-muted">{ending}</p>}
      {series && gamesPlayed > 1 && (
        <p className="flex flex-wrap justify-center gap-x-3 text-sm">
          <span className="text-muted">Match after {gamesPlayed} games:</span>
          {room.players.map((player, seat) => (
            <span key={player.id} className={`font-bold ${SEAT_TEXT_CLASS[seat]}`}>
              {nameOf(seat)} {series.wins[seat] ?? 0}
            </span>
          ))}
          {series.draws > 0 && <span className="text-muted">Draws {series.draws}</span>}
        </p>
      )}
    </div>
  );
}
