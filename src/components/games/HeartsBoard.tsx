"use client";

import { cardLabel } from "@/lib/games/cards";
import { legalCards, pointsOf, type HeartsMove, type HeartsPrivateView, type HeartsState } from "@/lib/games/hearts";
import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import { isMyTurn, seatName } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";
import { PlayingCard } from "./PlayingCard";

export function HeartsBoard({ room, mySeat, isSending, privateView, onMove }: GameBoardProps<HeartsState>) {
  const state = room.state;
  const { handSizes, turnSeat, trick, lastTrick, heartsBroken, roundPoints, scores, round, lastRound, target, removedCards } =
    state;
  const hand = (privateView as HeartsPrivateView | null)?.hand ?? [];
  const myTurn = isMyTurn(room, mySeat) && !isSending;
  const playable = myTurn ? legalCards(hand, state) : [];
  // Between tricks, keep showing the finished trick so everyone sees who took it.
  const shownPlays = trick.length > 0 ? trick : (lastTrick?.plays ?? []);
  const isShowingLastTrick = trick.length === 0 && lastTrick !== null;
  const trickPoints = shownPlays.reduce((sum, play) => sum + pointsOf(play.card), 0);
  const isNewRound = trick.length === 0 && state.trickNumber === 1 && lastRound !== null;

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Scores */}
      <div className="w-full max-w-xl overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-surface-raised text-xs text-muted">
              <th className="px-2 py-1 text-left">Round {round}</th>
              {handSizes.map((_, seat) => (
                <th
                  key={seat}
                  className={`max-w-16 truncate px-1 py-1 ${SEAT_TEXT_CLASS[seat]} ${seat === turnSeat && room.status === "playing" ? "underline" : ""}`}
                >
                  {seatName(room, mySeat, seat)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-line/40">
              <td className="px-2 py-1 text-muted">This round</td>
              {roundPoints.map((points, seat) => (
                <td key={seat} className="px-1 py-1 text-center">
                  {points > 0 ? `${points} ♥` : "-"}
                </td>
              ))}
            </tr>
            <tr className="border-t border-line bg-surface-raised font-bold">
              <td className="px-2 py-1">Total (of {target})</td>
              {scores.map((score, seat) => (
                <td key={seat} className={`px-1 py-1 text-center ${SEAT_TEXT_CLASS[seat]}`}>
                  {score}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      {isNewRound && lastRound && (
        <p className="animate-pop-in text-center text-sm text-warning">
          {lastRound.moonSeat !== null
            ? `🌙 ${seatName(room, mySeat, lastRound.moonSeat)} shot the moon! Everyone else takes 26.`
            : `Round over. New hands dealt.`}
        </p>
      )}

      {/* Table */}
      <div className="flex min-h-36 w-full max-w-xl flex-col items-center justify-center gap-2 rounded-2xl border border-line bg-emerald-950/40 p-3">
        {shownPlays.length === 0 ? (
          <p className="text-sm text-muted">
            {room.status === "playing" && turnSeat !== null ? `${seatName(room, mySeat, turnSeat)} lead${turnSeat === mySeat ? "" : "s"} the next trick.` : ""}
          </p>
        ) : (
          <div className="flex flex-wrap justify-center gap-2">
            {shownPlays.map((play) => {
              const isWinner = isShowingLastTrick && lastTrick?.winnerSeat === play.seat;
              return (
                <div key={`${play.seat}-${play.card}`} className="flex flex-col items-center gap-1">
                  <PlayingCard
                    card={play.card}
                    size="lg"
                    className={`animate-flip-in ${isWinner ? "ring-4 ring-warning" : ""} ${isShowingLastTrick && !isWinner ? "opacity-60" : ""}`}
                  />
                  <span className={`max-w-16 truncate text-xs ${SEAT_TEXT_CLASS[play.seat]}`}>{seatName(room, mySeat, play.seat)}</span>
                </div>
              );
            })}
          </div>
        )}
        {isShowingLastTrick && lastTrick && (
          <p key={room.version} className="animate-pop-in text-sm text-muted">
            {seatName(room, mySeat, lastTrick.winnerSeat)} took the trick{trickPoints > 0 ? ` (+${trickPoints} ♥)` : ""}.
          </p>
        )}
        {!heartsBroken && room.status === "playing" && <p className="text-xs text-muted">Hearts not broken yet</p>}
      </div>

      {mySeat !== null && room.status === "playing" && (
        <div className="flex w-full flex-col items-center gap-2">
          <p className="text-xs font-semibold text-muted uppercase">
            Your hand{myTurn ? " · your turn" : turnSeat === null ? " · dealing…" : ` · ${seatName(room, mySeat, turnSeat)} to play`}
          </p>
          <div className="flex max-w-xl flex-wrap justify-center gap-1.5">
            {hand.map((card) => {
              const canPlay = playable.includes(card);
              const move: HeartsMove = { card };
              return (
                <PlayingCard
                  key={card}
                  card={card}
                  isPlayable={canPlay}
                  isDimmed={myTurn && !canPlay}
                  onClick={() => onMove(move)}
                />
              );
            })}
          </div>
        </div>
      )}

      <p className="text-center text-xs text-muted">
        Follow suit if you can. Each ♥ is 1 point, Q♠ is 13. Lowest score wins when someone hits {target}.
        {removedCards.length > 0 && ` Removed so the deck deals evenly: ${removedCards.map(cardLabel).join(", ")}.`}
      </p>
    </div>
  );
}
