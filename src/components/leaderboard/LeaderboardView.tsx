"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AvatarBadge } from "@/components/account/AvatarBadge";
import { PlayerName } from "@/components/account/PlayerName";
import { Panel } from "@/components/ui/Panel";
import { useAuth } from "@/lib/client/auth";
import { fetchLeaderboard } from "@/lib/client/socialApi";
import { GAME_CATALOG } from "@/lib/games/catalog";
import { STARTING_RATING, type Leaderboard, type LeaderboardRow } from "@/lib/leaderboard/types";

const ALL_GAMES = "all";
const MEDALS = ["🥇", "🥈", "🥉"];

/** Games in A-Z order for the picker, so a long list is easy to scan. */
const GAME_OPTIONS = [...GAME_CATALOG].sort((a, b) => a.name.localeCompare(b.name));

function Row({ row, isMe, byRating }: { row: LeaderboardRow; isMe: boolean; byRating: boolean }) {
  return (
    <li
      className={
        "flex items-center gap-3 rounded-xl px-3 py-2 " +
        (isMe ? "border border-accent bg-accent/10" : "bg-surface-raised")
      }
    >
      <span className="w-8 shrink-0 text-center font-bold tabular-nums text-muted">{MEDALS[row.rank - 1] ?? row.rank}</span>
      <AvatarBadge avatarId={row.avatar} frameId={row.frame} size="sm" />
      <div className="min-w-0 flex-1">
        <PlayerName name={isMe ? `${row.name} (you)` : row.name} look={row} className="font-semibold" />
        <p className="text-xs text-muted">
          {row.wins}W · {row.losses}L{row.draws > 0 ? ` · ${row.draws}D` : ""} · {row.games} {row.games === 1 ? "game" : "games"}
        </p>
      </div>
      <span className="shrink-0 text-right font-extrabold tabular-nums">
        {byRating ? row.rating : row.wins}
        <span className="block text-[10px] font-normal text-muted">{byRating ? "rating" : "wins"}</span>
      </span>
    </li>
  );
}

export function LeaderboardView() {
  const { isLoaded, session } = useAuth();
  const [game, setGame] = useState<string>(ALL_GAMES);
  const [board, setBoard] = useState<{ game: string; data: Leaderboard } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const viewerId = session?.user.id ?? null;

  useEffect(() => {
    if (!isLoaded) {
      return;
    }
    let isActive = true;
    fetchLeaderboard(game === ALL_GAMES ? null : game)
      .then((data) => {
        if (isActive) {
          setBoard({ game, data });
          setError(null);
        }
      })
      .catch((loadError: unknown) => {
        if (isActive) {
          setError(loadError instanceof Error ? loadError.message : "Could not load the leaderboard.");
        }
      });
    return () => {
      isActive = false;
    };
  }, [game, isLoaded, viewerId]);

  const byRating = game !== ALL_GAMES;
  const isLoading = board?.game !== game && error === null;
  const rows = board?.game === game ? board.data.rows : [];
  const me = board?.game === game ? board.data.me : null;
  const meIsListed = me !== null && rows.some((row) => row.id === me.id);

  return (
    <Panel className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">🏆 Leaderboard</h1>
          <p className="text-sm text-muted">
            {byRating ? `Best rated players. Everyone starts at ${STARTING_RATING}.` : "Most wins across every game."}
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <span className="sr-only">Game</span>
          <select
            value={game}
            onChange={(event) => setGame(event.target.value)}
            className="rounded-xl border border-line bg-page px-3 py-2 text-base text-ink outline-none focus:border-accent sm:text-sm"
          >
            <option value={ALL_GAMES}>🎮 All games</option>
            {GAME_OPTIONS.map((info) => (
              <option key={info.type} value={info.type}>
                {info.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && (
        <p role="alert" className="text-center text-sm text-danger">
          {error}
        </p>
      )}

      {isLoading && <p className="animate-pulse py-6 text-center text-muted">Loading…</p>}

      {!isLoading && !error && rows.length === 0 && (
        <p className="py-6 text-center text-muted">No ranked games here yet. Be the first! 🚀</p>
      )}

      {rows.length > 0 && (
        <ol className="flex flex-col gap-1.5">
          {rows.map((row) => (
            <Row key={row.id} row={row} isMe={row.id === viewerId} byRating={byRating} />
          ))}
        </ol>
      )}

      {me && !meIsListed && (
        <div>
          <p className="mb-1.5 text-xs font-semibold text-muted">Your place</p>
          <ol>
            <Row row={me} isMe byRating={byRating} />
          </ol>
        </div>
      )}

      <div className="rounded-xl bg-surface-raised p-3 text-xs text-muted">
        <p>
          <span className="font-semibold text-ink">Ranked games</span> are online games where every player is signed in.
          Beat stronger players to climb faster.
        </p>
        {isLoaded && !session && (
          <p className="mt-1">
            <Link href="/account" className="underline">
              Sign in
            </Link>{" "}
            to get on the board.
          </p>
        )}
        {session && (
          <p className="mt-1">
            Your name here comes from your{" "}
            <Link href="/account" className="underline">
              account
            </Link>
            .
          </p>
        )}
      </div>
    </Panel>
  );
}
