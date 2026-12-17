"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { usePlayer } from "@/hooks/usePlayer";
import { getGameInfo, maxPlayersOf, minPlayersOf, playerCountLabel, supportsPlayerCount, type GameInfo } from "@/lib/games/catalog";
import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import { OFFLINE_GAMES, type OfflineGame } from "@/lib/offline/games";
import { isFinished, startLocalMatch, type LocalMatch } from "@/lib/offline/localMatch";
import { saveLocalMatch, useSavedMatch } from "@/lib/offline/matchStore";
import { prepareForOffline, type OfflineReadiness } from "@/lib/offline/prepare";
import { PLAYER_NAME_MAX_LENGTH } from "@/lib/rooms/types";
import { LocalGame } from "./LocalGame";

/** Party games that were already one-phone games, with their own pages. */
const PARTY_GAMES = [
  { href: "/imposter", icon: "🕵️", name: "Word Imposter", label: "3 to 20 players", tagline: "Everyone knows the secret word except the imposter." },
  { href: "/charades", icon: "🎭", name: "Charades Rush", label: "2 to 4 teams", tagline: "Act out or describe words before the timer runs out." },
];

const PLAYER_FILTERS: { count: number; label: string }[] = [
  { count: 2, label: "2" },
  { count: 3, label: "3" },
  { count: 4, label: "4" },
  { count: 5, label: "5+" },
];

const NAMES_KEY = "simple-multiplayer:offline-names";

function readSavedNames(): string[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(NAMES_KEY) ?? "[]") as unknown;
    return Array.isArray(parsed) ? parsed.filter((name): name is string => typeof name === "string") : [];
  } catch {
    return [];
  }
}

function saveNames(names: string[]) {
  try {
    window.localStorage.setItem(NAMES_KEY, JSON.stringify(names));
  } catch {
    // Not kept; the defaults come back next time.
  }
}

function chipClass(isActive: boolean): string {
  return (
    "shrink-0 rounded-full border px-3.5 py-2 text-sm transition " +
    (isActive ? "border-accent bg-accent/25 text-ink" : "border-line text-muted hover:border-accent")
  );
}

function matchesFilter(info: GameInfo, count: number | null): boolean {
  if (count === null) return true;
  return count >= 5 ? maxPlayersOf(info) >= 5 : supportsPlayerCount(info, count);
}

const READINESS_TEXT: Record<OfflineReadiness, string | null> = {
  checking: "Saving games to this phone…",
  ready: "✓ Saved on this phone: works with no internet",
  failed: "Couldn't save every game yet. Open this page again while online.",
  unsupported: null,
};

/** The offline games page: pick a game, name the players, then play on this one phone. */
export function OfflineHub() {
  const { match, isLoaded } = useSavedMatch();
  const [isPlaying, setIsPlaying] = useState(false);
  const [setupGame, setSetupGame] = useState<OfflineGame | null>(null);
  const [playerFilter, setPlayerFilter] = useState<number | null>(null);
  const [readiness, setReadiness] = useState<OfflineReadiness>("checking");

  useEffect(() => {
    let cancelled = false;
    const run = () => {
      prepareForOffline()
        .catch(() => "failed" as const)
        .then((result) => {
          if (!cancelled) setReadiness(result);
        });
    };
    if (navigator.onLine) {
      // Let the page settle first so saving games never slows the first screen down.
      const timer = window.setTimeout(run, 600);
      return () => {
        cancelled = true;
        window.clearTimeout(timer);
      };
    }
    // Offline already: whatever was saved earlier is what there is.
    const timer = window.setTimeout(() => {
      if (!cancelled) setReadiness(navigator.serviceWorker?.controller ? "ready" : "unsupported");
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  if (isPlaying && match) {
    return <LocalGame match={match} onExit={() => setIsPlaying(false)} />;
  }

  if (setupGame) {
    return (
      <PlayerSetup
        game={setupGame}
        onBack={() => setSetupGame(null)}
        onStarted={() => {
          setSetupGame(null);
          setIsPlaying(true);
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }

  const games = OFFLINE_GAMES.map((game) => ({ game, info: getGameInfo(game.type) })).filter(({ info }) =>
    matchesFilter(info, playerFilter),
  );
  const readinessText = READINESS_TEXT[readiness];

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <div className="pt-2 text-center sm:pt-6">
        <p className="text-4xl" aria-hidden>
          📴
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
          Offline <span className="text-accent">games</span>
        </h1>
        <p className="mt-2 text-sm text-muted sm:text-base">One phone, everyone around it. No internet, no sign-in.</p>
        {readinessText && (
          <p
            className={
              "mt-3 inline-block rounded-full border px-3 py-1 text-xs font-semibold " +
              (readiness === "ready" ? "border-success/50 text-success" : readiness === "failed" ? "border-warning/50 text-warning" : "animate-pulse border-line text-muted")
            }
          >
            {readinessText}
          </p>
        )}
      </div>

      {isLoaded && match && <ContinueCard match={match} onContinue={() => setIsPlaying(true)} />}

      <section aria-labelledby="party-offline" className="flex flex-col gap-3">
        <h2 id="party-offline" className="text-lg font-bold">
          Party games <span className="text-sm font-normal text-muted">· for a big group</span>
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {PARTY_GAMES.map((game) => (
            <Link
              key={game.href}
              href={game.href}
              className="group flex items-center gap-3 rounded-2xl border border-accent/60 bg-accent/10 p-4 shadow-xl transition hover:border-accent hover:bg-accent/20"
            >
              <span className="text-3xl" aria-hidden>
                {game.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{game.name}</span>
                <span className="block text-xs font-semibold text-accent">{game.label}</span>
                <span className="mt-0.5 block line-clamp-2 text-sm text-muted">{game.tagline}</span>
              </span>
              <span className="shrink-0 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-on-accent group-hover:bg-accent-strong">
                Play
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="board-offline" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="board-offline" className="text-lg font-bold">
            Pass-and-play games
          </h2>
          <span className="shrink-0 text-sm text-muted">{games.length} games</span>
        </div>
        <p className="-mt-2 text-sm text-muted">Take your turn, then hand the phone to the next player.</p>

        <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
          <span className="shrink-0 text-sm text-muted">👥 Players:</span>
          <button type="button" aria-pressed={playerFilter === null} onClick={() => setPlayerFilter(null)} className={chipClass(playerFilter === null)}>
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

        {games.length === 0 ? (
          <p className="py-8 text-center text-muted">No pass-and-play games for that many players yet. Try a party game above.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            {games.map(({ game, info }) => (
              <button
                key={game.type}
                type="button"
                onClick={() => {
                  setSetupGame(game);
                  window.scrollTo({ top: 0 });
                }}
                className={
                  "group flex flex-col gap-1.5 rounded-2xl border border-line bg-surface/80 p-3 text-left shadow-xl transition sm:gap-2 sm:p-4 " +
                  "hover:-translate-y-0.5 hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-[0.98]"
                }
              >
                <span className="text-2xl sm:text-3xl" aria-hidden>
                  {info.icon}
                </span>
                <span className="font-bold leading-tight sm:text-lg">{info.name}</span>
                <span className="text-xs font-semibold text-accent/90">👥 {playerCountLabel(info)}</span>
                <span className="line-clamp-2 text-xs text-muted sm:line-clamp-none sm:text-sm">{info.tagline}</span>
                <span className="mt-auto pt-1 text-sm font-semibold text-accent">Play →</span>
              </button>
            ))}
          </div>
        )}
      </section>

      <p className="text-center text-sm text-muted">
        Want to play on separate phones?{" "}
        <Link href="/" className="font-semibold text-accent underline">
          Play online
        </Link>
      </p>
    </div>
  );
}

function ContinueCard({ match, onContinue }: { match: LocalMatch; onContinue: () => void }) {
  const info = getGameInfo(match.gameType);
  return (
    <button
      type="button"
      onClick={onContinue}
      className="group flex items-center gap-3 rounded-2xl border-2 border-success/60 bg-success/10 p-4 text-left shadow-xl transition hover:bg-success/15"
    >
      <span className="text-3xl" aria-hidden>
        {info.icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold text-success">{isFinished(match) ? "Last game" : "Game in progress"}</span>
        <span className="block font-bold">{info.name}</span>
        <span className="block truncate text-sm text-muted">
          {match.names.map((name, seat) => (
            <span key={seat} className={`mr-2 ${SEAT_TEXT_CLASS[seat]}`}>
              {name}
            </span>
          ))}
        </span>
      </span>
      <span className="shrink-0 rounded-xl bg-success px-4 py-2.5 text-sm font-semibold text-page">Continue</span>
    </button>
  );
}

interface PlayerSetupProps {
  game: OfflineGame;
  onBack: () => void;
  onStarted: () => void;
}

/** Choose how many play and type their names. Names are kept for next time. */
function PlayerSetup({ game, onBack, onStarted }: PlayerSetupProps) {
  const info = getGameInfo(game.type);
  const min = minPlayersOf(info);
  const max = maxPlayersOf(info);
  const { player } = usePlayer();
  const [names, setNames] = useState<string[]>(() => {
    const saved = readSavedNames();
    if (saved.length === 0 && player?.name) saved.push(player.name);
    return saved;
  });
  const [count, setCount] = useState(() => Math.min(max, Math.max(min, readSavedNames().length || min)));
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const shownNames = Array.from({ length: count }, (_, seat) => names[seat] ?? "");

  async function start() {
    const finalNames = shownNames.map((name, seat) => name.trim().slice(0, PLAYER_NAME_MAX_LENGTH) || `Player ${seat + 1}`);
    setIsStarting(true);
    setError(null);
    try {
      const engine = await game.loadEngine();
      saveNames([...finalNames, ...names.slice(count)].slice(0, 8));
      saveLocalMatch(startLocalMatch(engine, game.type, finalNames));
      onStarted();
    } catch {
      setError("This game hasn't been saved on this phone yet. Connect to the internet once, then try again.");
      setIsStarting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <button type="button" onClick={onBack} className="self-start rounded-lg px-2 py-1.5 text-sm font-semibold text-muted hover:text-ink">
        ← Offline games
      </button>

      <Panel className="flex flex-col gap-5">
        <div className="flex items-center gap-3">
          <span className="text-4xl" aria-hidden>
            {info.icon}
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold leading-tight">{info.name}</h1>
            <p className="text-sm text-muted">{info.tagline}</p>
          </div>
        </div>

        {min !== max && (
          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold">How many players?</span>
            <div className="flex items-center gap-2">
              <Button variant="secondary" aria-label="Fewer players" disabled={count <= min} onClick={() => setCount(count - 1)} className="size-10 px-0">
                −
              </Button>
              <span className="w-8 text-center text-2xl font-bold" aria-live="polite">
                {count}
              </span>
              <Button variant="secondary" aria-label="More players" disabled={count >= max} onClick={() => setCount(count + 1)} className="size-10 px-0">
                +
              </Button>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <span className="font-semibold">Names <span className="text-sm font-normal text-muted">· optional, in turn order</span></span>
          {shownNames.map((name, seat) => (
            <div key={seat} className="flex items-center gap-2">
              <span className={`w-6 shrink-0 text-center font-bold ${SEAT_TEXT_CLASS[seat]}`}>{seat + 1}</span>
              <input
                value={name}
                placeholder={`Player ${seat + 1}`}
                maxLength={PLAYER_NAME_MAX_LENGTH}
                autoComplete="off"
                enterKeyHint={seat === count - 1 ? "done" : "next"}
                aria-label={`Player ${seat + 1} name`}
                onChange={(event) => {
                  const next = [...names];
                  while (next.length < seat) next.push("");
                  next[seat] = event.target.value;
                  setNames(next);
                }}
                className="w-full rounded-xl border border-line bg-page px-3.5 py-2.5 text-base text-ink outline-none placeholder:text-muted/60 focus:border-accent sm:text-sm"
              />
            </div>
          ))}
        </div>

        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}

        <Button onClick={start} disabled={isStarting} className="py-3 text-base">
          {isStarting ? "Setting up…" : `Start · ${count} players`}
        </Button>
        <p className="-mt-2 text-center text-xs text-muted">Player 1 goes first. Offline games don&apos;t earn coins.</p>
      </Panel>
    </div>
  );
}
