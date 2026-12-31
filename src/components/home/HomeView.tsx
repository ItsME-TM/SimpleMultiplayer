"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { DailyRewardCard } from "@/components/account/DailyRewardCard";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { TextInput } from "@/components/ui/TextInput";
import { Toast } from "@/components/ui/Toast";
import { usePlayer } from "@/hooks/usePlayer";
import { createRoom } from "@/lib/client/roomsApi";
import {
  GAME_CATALOG,
  GAME_CATEGORIES,
  maxPlayersOf,
  playerCountLabel,
  supportsPlayerCount,
  type GameCategory,
  type GameInfo,
} from "@/lib/games/catalog";
import type { GameType } from "@/lib/games/types";
import { MAX_ROOM_MEMBERS, normalizeRoomCode, PLAYER_NAME_MAX_LENGTH, ROOM_CODE_LENGTH } from "@/lib/rooms/types";

/** One-phone games. They run entirely in the browser (and offline), so they live on their own pages, not in rooms. */
const PARTY_GAMES = [
  {
    href: "/imposter",
    icon: "🕵️",
    label: "3 to 20 players · one phone",
    name: "Word Imposter",
    tagline: "Everyone knows the secret word except the imposter. Give hints, find the faker.",
  },
  {
    href: "/charades",
    icon: "🎭",
    label: "2 to 4 teams · one phone",
    name: "Charades Rush",
    tagline: "Act out or describe as many words as you can before the timer runs out.",
  },
  {
    href: "/offline",
    icon: "♟️🎲",
    label: "2 to 6 players · one phone",
    name: "27 pass-and-play games",
    tagline: "Chess, Connect Four, Yacht Dice, Snakes & Ladders and more. Take your turn, pass the phone.",
  },
];

function subscribeOnline(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/** False while the phone has no connection. Always true on the server. */
function useIsOnline(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}

/** Player-count filter chips. "5" also matches 6-player games, since few games need exactly 5. */
const PLAYER_FILTERS: { count: number; label: string }[] = [
  { count: 2, label: "2" },
  { count: 3, label: "3" },
  { count: 4, label: "4" },
  { count: 5, label: "5+" },
];

function matchesPlayerFilter(game: GameInfo, count: number | null): boolean {
  if (count === null) {
    return true;
  }
  return count >= 5 ? maxPlayersOf(game) >= 5 : supportsPlayerCount(game, count);
}

/** Sentinel for "creating a lobby room" in the creating state. */
const LOBBY = "lobby";

const NAME_REQUIRED_MESSAGE = "Enter your name first, so your friend knows who's playing.";

function chipClass(isActive: boolean): string {
  return (
    "shrink-0 rounded-full border px-3.5 py-2 text-sm transition " +
    (isActive ? "border-accent bg-accent/25 text-ink" : "border-line text-muted hover:border-accent")
  );
}

function matchesSearch(game: GameInfo, search: string): boolean {
  const query = search.trim().toLowerCase();
  if (query.length === 0) {
    return true;
  }
  return game.name.toLowerCase().includes(query) || game.tagline.toLowerCase().includes(query);
}

export function HomeView() {
  const router = useRouter();
  const { player, isLoaded, savePlayerName } = usePlayer();
  const nameInputRef = useRef<HTMLInputElement>(null);
  const joinInputRef = useRef<HTMLInputElement>(null);
  const isOnline = useIsOnline();
  // The name box shows when there is no saved name yet, or when the player taps "Change".
  const [isEditingName, setIsEditingName] = useState(false);
  // The room code box stays tucked away until asked for, so nothing on the first screen is a
  // text box that could pull up the keyboard.
  const [isJoinOpen, setIsJoinOpen] = useState(false);
  // null = the player hasn't typed yet, so we show the saved name.
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<GameCategory | null>(null);
  const [playerFilter, setPlayerFilter] = useState<number | null>(null);
  const [creatingGame, setCreatingGame] = useState<GameType | typeof LOBBY | null>(null);
  // Next keeps this page alive (hidden) while a room is open, state included. Its effects are
  // cleaned up when it is hidden, so clear "Creating room…" then, or every Create button is still
  // stuck when the player comes back from the room.
  useEffect(() => () => setCreatingGame(null), []);
  const [createError, setCreateError] = useState<string | null>(null);
  const clearCreateError = useCallback(() => setCreateError(null), []);

  const nameValue = nameDraft ?? player?.name ?? "";
  const hasName = nameValue.trim().length > 0;
  const hasSavedName = Boolean(player?.name?.trim());
  const showNameBox = isLoaded && (!hasSavedName || isEditingName);
  const visibleGames = GAME_CATALOG.filter(
    (game) =>
      (category === null || game.category === category) &&
      matchesPlayerFilter(game, playerFilter) &&
      matchesSearch(game, search),
  );

  /** The name field sits at the top of a long page, so bring it into view instead of failing silently. */
  function askForName() {
    setNameError(NAME_REQUIRED_MESSAGE);
    flushSync(() => setIsEditingName(true));
    nameInputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    nameInputRef.current?.focus({ preventScroll: true });
  }

  /** Opens the room code box and puts the cursor in it, straight from the tap so phones show the keyboard. */
  function openJoin() {
    flushSync(() => setIsJoinOpen(true));
    joinInputRef.current?.focus();
  }

  /** `gameType` null creates a lobby room where the group picks games together. */
  async function handleCreate(gameType: GameType | null) {
    if (!hasName) {
      askForName();
      return;
    }

    setCreateError(null);
    setCreatingGame(gameType ?? LOBBY);
    try {
      const credentials = savePlayerName(nameValue);
      const room = await createRoom(gameType, credentials);
      router.push(`/room/${room.code}`);
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : "Could not create the room.");
      setCreatingGame(null);
    }
  }

  function handleJoin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = normalizeRoomCode(joinCode);
    if (code.length !== ROOM_CODE_LENGTH) {
      setJoinError(`Room codes are ${ROOM_CODE_LENGTH} characters, like ABC123.`);
      return;
    }
    if (hasName) {
      savePlayerName(nameValue);
    }
    router.push(`/room/${code}`);
  }

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <div className="pt-2 text-center sm:pt-8">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">
          Play with friends. <span className="text-accent">Right now.</span>
        </h1>
        <p className="mt-2 text-sm text-muted sm:mt-3 sm:text-base">
          Pick a game, share the link, and play live. No account needed.
        </p>
      </div>

      {!isOnline && (
        <Link
          href="/offline"
          className="animate-pop-in flex items-center gap-3 rounded-2xl border border-warning/60 bg-warning/10 p-4 shadow-xl"
        >
          <span className="text-2xl" aria-hidden>
            📴
          </span>
          <span className="min-w-0 flex-1 text-sm">
            <span className="block font-bold text-warning">You&apos;re offline</span>
            Online rooms need the internet, but the offline games still work.
          </span>
          <span className="shrink-0 rounded-xl bg-warning px-3 py-2 text-sm font-semibold text-page">Play</span>
        </Link>
      )}

      <DailyRewardCard hideWhenClaimed />

      <Panel className="flex flex-col gap-3">
        {showNameBox ? (
          <div>
            <label htmlFor="player-name" className="mb-2 block text-sm font-semibold">
              Your name
            </label>
            <TextInput
              ref={nameInputRef}
              id="player-name"
              placeholder="e.g. Alex"
              maxLength={PLAYER_NAME_MAX_LENGTH}
              autoComplete="nickname"
              enterKeyHint="done"
              value={nameValue}
              aria-invalid={nameError !== null}
              aria-describedby={nameError ? "player-name-error" : undefined}
              className={nameError ? "border-danger" : ""}
              onChange={(event) => {
                setNameDraft(event.target.value);
                setNameError(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.currentTarget.blur();
              }}
              onBlur={() => {
                if (hasName) {
                  savePlayerName(nameValue);
                  setIsEditingName(false);
                }
              }}
            />
            {nameError && (
              <p id="player-name-error" role="alert" className="mt-2 text-sm text-danger">
                {nameError}
              </p>
            )}
          </div>
        ) : (
          <div className="flex min-h-10 items-center justify-between gap-3">
            <p className="min-w-0 truncate text-sm text-muted">
              {isLoaded ? (
                <>
                  Playing as <span className="font-bold text-ink">{player?.name}</span>
                </>
              ) : (
                "\u00a0"
              )}
            </p>
            {isLoaded && (
              <button
                type="button"
                onClick={() => {
                  flushSync(() => setIsEditingName(true));
                  nameInputRef.current?.focus();
                }}
                className="shrink-0 rounded-lg px-2 py-1 text-sm font-semibold text-accent hover:bg-accent/10"
              >
                Change
              </button>
            )}
          </div>
        )}

        {isJoinOpen ? (
          <form onSubmit={handleJoin} className="border-t border-line pt-3">
            <label htmlFor="room-code" className="mb-2 block text-sm font-semibold">
              Room code from a friend
            </label>
            <div className="flex gap-2">
              <TextInput
                ref={joinInputRef}
                id="room-code"
                placeholder="ABC123"
                maxLength={ROOM_CODE_LENGTH}
                autoComplete="off"
                autoCapitalize="characters"
                autoCorrect="off"
                enterKeyHint="go"
                spellCheck={false}
                value={joinCode}
                onChange={(event) => {
                  setJoinCode(event.target.value.toUpperCase());
                  setJoinError(null);
                }}
                className="font-mono tracking-widest uppercase"
              />
              <Button type="submit" className="shrink-0">
                Join
              </Button>
            </div>
            {joinError && (
              <p role="alert" className="mt-2 text-sm text-danger">
                {joinError}
              </p>
            )}
            <button
              type="button"
              onClick={() => {
                setIsJoinOpen(false);
                setJoinCode("");
                setJoinError(null);
              }}
              className="mt-2 text-xs text-muted underline"
            >
              Cancel
            </button>
          </form>
        ) : null}
      </Panel>

      <div className="grid gap-3 sm:grid-cols-[2fr_1fr] sm:gap-4">
        <button
          type="button"
          disabled={creatingGame !== null}
          onClick={() => handleCreate(null)}
          className={
            "group flex items-center gap-3 rounded-2xl border-2 border-accent bg-accent/15 p-4 text-left shadow-xl transition active:scale-[0.99] sm:gap-4 sm:p-5 " +
            "hover:bg-accent/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-wait disabled:opacity-70"
          }
        >
          <div className="text-3xl sm:text-4xl" aria-hidden>
            🎪
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-bold sm:text-lg">Create a game room</h2>
            <p className="text-xs font-semibold text-accent">2 to {MAX_ROOM_MEMBERS} people · each on their own phone</p>
            <p className="mt-1 text-sm text-muted">Get your friends in, then pick any game together.</p>
          </div>
          <span className="shrink-0 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-on-accent group-hover:bg-accent-strong">
            {creatingGame === LOBBY ? "Creating…" : "Create"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => (isJoinOpen ? joinInputRef.current?.focus() : openJoin())}
          aria-expanded={isJoinOpen}
          aria-controls="room-code"
          className={
            "group flex items-center gap-3 rounded-2xl border border-line bg-surface/80 p-4 text-left shadow-xl transition active:scale-[0.99] sm:flex-col sm:items-start sm:justify-center sm:gap-1 sm:p-5 " +
            "hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          }
        >
          <span className="text-3xl sm:text-4xl" aria-hidden>
            🔑
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold sm:text-lg">Join with a code</span>
            <span className="block text-sm text-muted">Got a code from a friend?</span>
          </span>
        </button>
      </div>

      <section aria-labelledby="party-heading" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="party-heading" className="text-lg font-bold">
            One phone, no internet <span className="text-sm font-normal text-muted">· pass it around</span>
          </h2>
          <Link href="/offline" className="shrink-0 text-sm font-semibold text-accent">
            All →
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
          {PARTY_GAMES.map((game) => (
            <Link
              key={game.href}
              href={game.href}
              className="group flex items-center gap-3 rounded-2xl border border-accent/60 bg-accent/10 p-4 shadow-xl transition hover:border-accent hover:bg-accent/20 sm:gap-4 sm:p-5"
            >
              <div className="text-3xl sm:text-4xl">{game.icon}</div>
              <div className="min-w-0 flex-1">
                <h3 className="font-bold sm:text-lg">{game.name}</h3>
                <p className="text-xs font-semibold text-accent">{game.label}</p>
                <p className="mt-1 line-clamp-2 text-sm text-muted">{game.tagline}</p>
              </div>
              <span className="shrink-0 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-on-accent group-hover:bg-accent-strong">
                Play
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="online-heading" className="flex flex-col gap-3">
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="online-heading" className="text-lg font-bold">
              Online games
            </h2>
            <span className="shrink-0 text-sm text-muted">{visibleGames.length} games</span>
          </div>
          <p className="text-sm text-muted">Tap a game to create a room for it, then send your friends the link.</p>
        </div>

        <TextInput
          type="search"
          placeholder="Search games…"
          aria-label="Search games"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        {/* Scrolls sideways on narrow phones instead of wrapping onto several lines. */}
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
          <button type="button" aria-pressed={category === null} onClick={() => setCategory(null)} className={chipClass(category === null)}>
            All
          </button>
          {GAME_CATEGORIES.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={category === item.id}
              onClick={() => setCategory(category === item.id ? null : item.id)}
              className={chipClass(category === item.id)}
            >
              {item.icon} {item.label}
            </button>
          ))}
        </div>

        <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
          <span className="shrink-0 text-sm text-muted">👥 Players:</span>
          <button
            type="button"
            aria-pressed={playerFilter === null}
            onClick={() => setPlayerFilter(null)}
            className={chipClass(playerFilter === null)}
          >
            Any
          </button>
          {PLAYER_FILTERS.map((item) => (
            <button
              key={item.count}
              type="button"
              aria-pressed={playerFilter === item.count}
              aria-label={`${item.label} players`}
              onClick={() => setPlayerFilter(playerFilter === item.count ? null : item.count)}
              className={chipClass(playerFilter === item.count)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {createError && <Toast text={createError} isError onDone={clearCreateError} />}

        {visibleGames.length === 0 ? (
          <p className="py-8 text-center text-muted">
            {search.trim() ? `No games match “${search}”.` : "No games match these filters."}
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            {visibleGames.map((game) => {
              const isCreating = creatingGame === game.type;
              return (
                <button
                  key={game.type}
                  type="button"
                  disabled={creatingGame !== null}
                  onClick={() => handleCreate(game.type)}
                  className={
                    "group flex flex-col gap-1.5 rounded-2xl border bg-surface/80 p-3 text-left shadow-xl transition sm:gap-2 sm:p-4 " +
                    "hover:-translate-y-0.5 hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
                    "disabled:cursor-wait disabled:hover:translate-y-0 " +
                    (isCreating ? "border-accent" : "border-line disabled:opacity-60")
                  }
                >
                  <span className="text-2xl sm:text-3xl" aria-hidden>
                    {game.icon}
                  </span>
                  <span className="font-bold leading-tight sm:text-lg">{game.name}</span>
                  <span className="text-xs font-semibold text-accent/90">👥 {playerCountLabel(game)}</span>
                  <span className="line-clamp-2 text-xs text-muted sm:line-clamp-none sm:text-sm">{game.tagline}</span>
                  <span className="mt-auto pt-1 text-sm font-semibold text-accent">
                    {isCreating ? "Creating room…" : "Create room →"}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
