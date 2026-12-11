"use client";

import { useState } from "react";
import { Panel } from "@/components/ui/Panel";
import { TextInput } from "@/components/ui/TextInput";
import { GAME_CATALOG, playerCountLabel, supportsPlayerCount } from "@/lib/games/catalog";
import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import type { GameType } from "@/lib/games/types";
import type { RoomPlayer } from "@/lib/rooms/types";

interface LobbyPanelProps {
  members: RoomPlayer[];
  myId: string | undefined;
  /** Only members can pick games; visitors see the list but must join first. */
  canPick: boolean;
  isSending: boolean;
  /** The game played last, shown first so "same again" is one tap. */
  lastGame: GameType | null;
  onStart: (gameType: GameType, playerIds: string[]) => void;
}

/**
 * The room between games: choose who plays, then tap any game that fits that many players.
 * Anyone in the room can pick, so a group can hop from game to game without a new room.
 */
export function LobbyPanel({ members, myId, canPick, isSending, lastGame, onStart }: LobbyPanelProps) {
  // Stores who sits OUT, so friends who join later are in by default.
  const [sittingOut, setSittingOut] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");

  const playing = members.filter((member) => !sittingOut.has(member.id));
  const count = playing.length;
  const query = search.trim().toLowerCase();
  const fitting = GAME_CATALOG.filter(
    (game) => supportsPlayerCount(game, count) && (query === "" || game.name.toLowerCase().includes(query)),
  ).sort((a, b) => Number(b.type === lastGame) - Number(a.type === lastGame));
  const otherCount = GAME_CATALOG.filter((game) => !supportsPlayerCount(game, count)).length;

  function toggle(memberId: string) {
    setSittingOut((current) => {
      const next = new Set(current);
      if (next.has(memberId)) {
        next.delete(memberId);
      } else {
        next.add(memberId);
      }
      return next;
    });
  }

  return (
    <Panel className="flex flex-col gap-4">
      <div>
        <h2 className="font-bold">Who&apos;s playing?</h2>
        <p className="text-xs text-muted">Tap a name to sit them out of the next game. They can still watch.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {members.map((member, index) => {
            const isIn = !sittingOut.has(member.id);
            return (
              <button
                key={member.id}
                type="button"
                aria-pressed={isIn}
                disabled={!canPick}
                onClick={() => toggle(member.id)}
                className={
                  "rounded-full border px-3 py-1.5 text-sm transition disabled:cursor-default " +
                  (isIn ? "border-accent bg-accent/15" : "border-line text-muted line-through")
                }
              >
                <span className={isIn ? SEAT_TEXT_CLASS[index] : ""}>{isIn ? "✓" : "○"}</span> {member.name}
                {member.id === myId && " (you)"}
              </button>
            );
          })}
        </div>
      </div>

      {count < 2 ? (
        <p className="rounded-xl bg-page/50 p-4 text-center text-sm text-muted">
          {members.length < 2
            ? "Waiting for friends to join… Share the code above. Games unlock once 2 or more people are in."
            : "Pick at least 2 players."}
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-bold">Pick a game for {count} players</h2>
            <span className="shrink-0 text-sm text-muted">{fitting.length} games</span>
          </div>
          {!canPick && <p className="text-sm text-muted">Join the room to pick a game.</p>}
          <TextInput type="search" placeholder="Search games…" aria-label="Search games" value={search} onChange={(event) => setSearch(event.target.value)} />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {fitting.map((game) => (
              <button
                key={game.type}
                type="button"
                disabled={!canPick || isSending}
                onClick={() => onStart(game.type, playing.map((member) => member.id))}
                className={
                  "flex flex-col gap-0.5 rounded-xl border bg-surface-raised p-3 text-left transition " +
                  "enabled:hover:-translate-y-0.5 enabled:hover:border-accent enabled:active:scale-95 disabled:opacity-60 " +
                  (game.type === lastGame ? "border-accent" : "border-line")
                }
              >
                <span className="text-xl" aria-hidden>
                  {game.icon}
                </span>
                <span className="font-semibold leading-tight">{game.name}</span>
                <span className="text-xs text-muted">
                  {game.type === lastGame ? "Play again · " : ""}
                  {playerCountLabel(game)}
                </span>
              </button>
            ))}
          </div>
          {otherCount > 0 && (
            <p className="text-center text-xs text-muted">
              {otherCount} more games need a different number of players. Sit people out or invite more friends to see them.
            </p>
          )}
        </div>
      )}
    </Panel>
  );
}
