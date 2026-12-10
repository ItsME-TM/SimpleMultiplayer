"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { TextInput } from "@/components/ui/TextInput";
import { usePlayer } from "@/hooks/usePlayer";
import { createRoom } from "@/lib/client/roomsApi";
import { GAME_CATALOG } from "@/lib/games/catalog";
import type { GameType } from "@/lib/games/types";
import { normalizeRoomCode, PLAYER_NAME_MAX_LENGTH, ROOM_CODE_LENGTH } from "@/lib/rooms/types";

/** One-phone party games. They run entirely in the browser, so they live on their own pages, not in rooms. */
const PARTY_GAMES = [
  {
    href: "/imposter",
    icon: "🕵️",
    label: "Party · 3 to 20 players · one phone",
    name: "Word Imposter",
    tagline: "Everyone knows the secret word except the imposter. Give hints, find the faker.",
  },
  {
    href: "/charades",
    icon: "🎭",
    label: "Party · 2 to 4 teams · one phone",
    name: "Charades Rush",
    tagline: "Act out or describe as many words as you can before the timer runs out.",
  },
];

export function HomeView() {
  const router = useRouter();
  const { player, isLoaded, savePlayerName } = usePlayer();
  // null = the player hasn't typed yet, so we show the saved name.
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState("");
  const [creatingGame, setCreatingGame] = useState<GameType | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const nameValue = nameDraft ?? player?.name ?? "";
  const hasName = nameValue.trim().length > 0;

  async function handleCreate(gameType: GameType) {
    if (!hasName) {
      setErrorMessage("Enter your name first.");
      return;
    }

    setErrorMessage(null);
    setCreatingGame(gameType);
    try {
      const credentials = savePlayerName(nameValue);
      const room = await createRoom(gameType, credentials);
      router.push(`/room/${room.code}`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Could not create the room.");
      setCreatingGame(null);
    }
  }

  function handleJoin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = normalizeRoomCode(joinCode);
    if (code.length !== ROOM_CODE_LENGTH) {
      setErrorMessage(`Room codes are ${ROOM_CODE_LENGTH} characters.`);
      return;
    }
    if (hasName) {
      savePlayerName(nameValue);
    }
    router.push(`/room/${code}`);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="pt-6 text-center sm:pt-10">
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
          Play with a friend. <span className="text-accent">Right now.</span>
        </h1>
        <p className="mt-3 text-muted">Pick a game, share the link, and play live. No account needed.</p>
      </div>

      <Panel>
        <label htmlFor="player-name" className="mb-2 block text-sm font-semibold">
          Your name
        </label>
        <TextInput
          id="player-name"
          placeholder={isLoaded ? "e.g. Alex" : "Loading…"}
          maxLength={PLAYER_NAME_MAX_LENGTH}
          value={nameValue}
          onChange={(event) => setNameDraft(event.target.value)}
        />
      </Panel>

      <div className="grid gap-4 sm:grid-cols-2">
        {PARTY_GAMES.map((game) => (
          <Link
            key={game.href}
            href={game.href}
            className="group flex items-center gap-4 rounded-2xl border border-accent/60 bg-accent/10 p-5 shadow-xl transition hover:border-accent hover:bg-accent/20"
          >
            <div className="text-4xl">{game.icon}</div>
            <div className="flex-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-accent">{game.label}</p>
              <h2 className="text-lg font-bold">{game.name}</h2>
              <p className="text-sm text-muted">{game.tagline}</p>
            </div>
            <span className="rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white group-hover:bg-accent-strong">
              Play
            </span>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {GAME_CATALOG.map((game) => (
          <Panel key={game.type} className="flex flex-col gap-3">
            <div className="text-3xl">{game.icon}</div>
            <div>
              <h2 className="text-lg font-bold">{game.name}</h2>
              <p className="text-sm text-muted">{game.tagline}</p>
            </div>
            <Button
              className="mt-auto"
              disabled={creatingGame !== null}
              onClick={() => handleCreate(game.type)}
            >
              {creatingGame === game.type ? "Creating…" : "Create room"}
            </Button>
          </Panel>
        ))}
      </div>

      <Panel>
        <form onSubmit={handleJoin} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="room-code" className="mb-2 block text-sm font-semibold">
              Got a room code?
            </label>
            <TextInput
              id="room-code"
              placeholder="ABC123"
              maxLength={ROOM_CODE_LENGTH}
              value={joinCode}
              onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
              className="font-mono tracking-widest uppercase"
            />
          </div>
          <Button type="submit" variant="secondary">
            Join room
          </Button>
        </form>
      </Panel>

      {errorMessage && <p className="text-center text-sm text-danger">{errorMessage}</p>}
    </div>
  );
}
