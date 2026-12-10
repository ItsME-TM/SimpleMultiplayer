"use client";

import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { TextInput } from "@/components/ui/TextInput";
import {
  hintOrder,
  MAX_PLAYERS,
  maxImposters,
  MIN_PLAYERS,
  PLAYER_NAME_MAX,
  roundPoints,
  startRound,
  type RoundOutcome,
  type RoundSetup,
} from "@/lib/imposter/game";
import { WORD_CATEGORIES } from "@/lib/imposter/words";

interface Player {
  id: number;
  name: string;
  score: number;
}

type Phase =
  | { kind: "setup" }
  | { kind: "reveal"; index: number; showing: boolean }
  | { kind: "hints" }
  | { kind: "vote"; selected: number | null }
  | { kind: "guess"; accused: number; wordShown: boolean }
  | { kind: "result"; accused: number; outcome: RoundOutcome; points: number[] };

const ALL_CATEGORY_IDS = WORD_CATEGORIES.map((category) => category.id);

export function ImposterGame() {
  const [players, setPlayers] = useState<Player[]>([]);
  const [nextId, setNextId] = useState(1);
  const [nameDraft, setNameDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [categoryIds, setCategoryIds] = useState<string[]>(ALL_CATEGORY_IDS);
  const [imposterCount, setImposterCount] = useState(1);
  const [usedWords, setUsedWords] = useState<Set<string>>(() => new Set());
  const [round, setRound] = useState<RoundSetup | null>(null);
  const [roundNumber, setRoundNumber] = useState(0);
  const [phase, setPhase] = useState<Phase>({ kind: "setup" });

  const effectiveImposters = Math.min(imposterCount, maxImposters(players.length));

  function addPlayer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = nameDraft.trim();
    if (!name) return;
    if (players.length >= MAX_PLAYERS) {
      setError(`Up to ${MAX_PLAYERS} players.`);
      return;
    }
    if (players.some((player) => player.name.toLowerCase() === name.toLowerCase())) {
      setError("That name is already in the game.");
      return;
    }
    setPlayers([...players, { id: nextId, name, score: 0 }]);
    setNextId(nextId + 1);
    setNameDraft("");
    setError(null);
  }

  function removePlayer(id: number) {
    setPlayers(players.filter((player) => player.id !== id));
  }

  function movePlayer(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= players.length) return;
    const updated = [...players];
    [updated[index], updated[target]] = [updated[target], updated[index]];
    setPlayers(updated);
  }

  function toggleCategory(id: string) {
    setCategoryIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  function beginRound() {
    if (players.length < MIN_PLAYERS) {
      setError(`Add at least ${MIN_PLAYERS} players.`);
      return;
    }
    if (categoryIds.length === 0) {
      setError("Pick at least one category.");
      return;
    }
    const setup = startRound(players.length, categoryIds, effectiveImposters, usedWords);
    setUsedWords(new Set(usedWords).add(setup.word));
    setRound(setup);
    setRoundNumber(roundNumber + 1);
    setError(null);
    setPhase({ kind: "reveal", index: 0, showing: false });
  }

  function finishRound(accused: number, outcome: RoundOutcome) {
    if (!round) return;
    const points = roundPoints(players.length, round.imposters, outcome);
    setPlayers(players.map((player, index) => ({ ...player, score: player.score + points[index] })));
    setPhase({ kind: "result", accused, outcome, points });
  }

  function resetScores() {
    setPlayers(players.map((player) => ({ ...player, score: 0 })));
    setRoundNumber(0);
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5 pt-4">
      <div className="text-center">
        <div className="text-4xl">🕵️</div>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Word Imposter</h1>
        <p className="mt-1 text-sm text-muted">
          One phone, {MIN_PLAYERS}+ players. Everyone gets the secret word except the imposter, who only sees the category.
        </p>
      </div>

      {phase.kind === "setup" && (
        <SetupScreen
          players={players}
          nameDraft={nameDraft}
          onNameDraft={setNameDraft}
          onAdd={addPlayer}
          onRemove={removePlayer}
          onMove={movePlayer}
          categoryIds={categoryIds}
          onToggleCategory={toggleCategory}
          onSelectAllCategories={() =>
            setCategoryIds(categoryIds.length === ALL_CATEGORY_IDS.length ? [] : ALL_CATEGORY_IDS)
          }
          imposterCount={effectiveImposters}
          maxImposterCount={maxImposters(players.length)}
          onImposterCount={setImposterCount}
          roundNumber={roundNumber}
          onResetScores={resetScores}
          onStart={beginRound}
          error={error}
        />
      )}

      {phase.kind === "reveal" && round && (
        <RevealScreen
          player={players[phase.index]}
          isImposter={round.imposters.includes(phase.index)}
          imposterCount={round.imposters.length}
          round={round}
          showing={phase.showing}
          position={phase.index + 1}
          total={players.length}
          onShow={() => setPhase({ ...phase, showing: true })}
          onHide={() =>
            setPhase(
              phase.index + 1 < players.length
                ? { kind: "reveal", index: phase.index + 1, showing: false }
                : { kind: "hints" },
            )
          }
        />
      )}

      {phase.kind === "hints" && round && (
        <Panel className="flex flex-col gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Round {roundNumber} · Hints</p>
            <h2 className="text-xl font-bold">
              Category: {round.category.icon} {round.category.name}
            </h2>
            <p className="mt-1 text-sm text-muted">
              Go around in this order. Everyone says one word or short hint about the secret word. Don&apos;t make it too
              obvious, or the imposter will figure it out! Do two laps if you like.
            </p>
          </div>
          <ol className="flex flex-col gap-2">
            {hintOrder(players.length, round.firstPlayer).map((playerIndex, order) => (
              <li
                key={players[playerIndex].id}
                className="flex items-center gap-3 rounded-xl border border-line bg-surface-raised px-3 py-2"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-sm font-bold text-on-accent">
                  {order + 1}
                </span>
                <span className="font-semibold">{players[playerIndex].name}</span>
                {order === 0 && <span className="ml-auto text-xs text-muted">starts</span>}
              </li>
            ))}
          </ol>
          <Button onClick={() => setPhase({ kind: "vote", selected: null })}>Everyone&apos;s done, time to vote</Button>
        </Panel>
      )}

      {phase.kind === "vote" && round && (
        <Panel className="flex flex-col gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Round {roundNumber} · Vote</p>
            <h2 className="text-xl font-bold">Who is the imposter?</h2>
            <p className="mt-1 text-sm text-muted">
              Discuss, then on the count of three everyone points at a suspect. Tap the player with the most votes.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {players.map((player, index) => (
              <button
                key={player.id}
                type="button"
                onClick={() => setPhase({ kind: "vote", selected: index })}
                className={
                  "rounded-xl border px-3 py-3 text-sm font-semibold transition " +
                  (phase.selected === index
                    ? "border-danger bg-danger/20 text-ink"
                    : "border-line bg-surface-raised hover:border-accent")
                }
              >
                {player.name}
              </button>
            ))}
          </div>
          <Button
            disabled={phase.selected === null}
            onClick={() => {
              if (phase.selected === null) return;
              if (round.imposters.includes(phase.selected)) {
                setPhase({ kind: "guess", accused: phase.selected, wordShown: false });
              } else {
                finishRound(phase.selected, "imposter-escaped");
              }
            }}
          >
            {phase.selected === null ? "Pick a player" : `Vote out ${players[phase.selected].name}`}
          </Button>
        </Panel>
      )}

      {phase.kind === "guess" && round && (
        <Panel className="flex flex-col gap-4 text-center">
          <div className="text-5xl">🎯</div>
          <h2 className="text-2xl font-bold">
            {players[phase.accused].name} was {round.imposters.length > 1 ? "an" : "the"} imposter!
          </h2>
          <p className="text-sm text-muted">
            Last chance: {players[phase.accused].name}, say your guess for the secret word out loud. Then reveal it.
          </p>
          {phase.wordShown ? (
            <>
              <SecretWord word={round.word} category={round.category.name} />
              <p className="font-semibold">Did the imposter guess it?</p>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="secondary" onClick={() => finishRound(phase.accused, "imposter-guessed")}>
                  Yes, guessed it
                </Button>
                <Button onClick={() => finishRound(phase.accused, "imposter-caught")}>No, wrong guess</Button>
              </div>
            </>
          ) : (
            <Button onClick={() => setPhase({ ...phase, wordShown: true })}>Reveal the word</Button>
          )}
        </Panel>
      )}

      {phase.kind === "result" && round && (
        <Panel className="flex flex-col gap-4">
          <div className="text-center">
            <div className="text-5xl">{phase.outcome === "imposter-caught" ? "🎉" : "🕵️"}</div>
            <h2 className="mt-1 text-2xl font-bold">
              {phase.outcome === "imposter-caught" && "The group wins!"}
              {phase.outcome === "imposter-guessed" && "Caught, but the imposter guessed the word!"}
              {phase.outcome === "imposter-escaped" && "The imposter survived!"}
            </h2>
            {phase.outcome === "imposter-escaped" && (
              <p className="mt-1 text-sm text-muted">{players[phase.accused].name} was innocent.</p>
            )}
          </div>
          <SecretWord word={round.word} category={round.category.name} />
          <p className="text-center text-sm">
            {round.imposters.length > 1 ? "Imposters: " : "Imposter: "}
            <span className="font-bold text-danger">
              {round.imposters.map((index) => players[index].name).join(" & ")}
            </span>
          </p>
          <Scoreboard players={players} points={phase.points} />
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => setPhase({ kind: "setup" })}>
              Edit players
            </Button>
            <Button onClick={beginRound}>Next round</Button>
          </div>
        </Panel>
      )}

      {phase.kind !== "setup" && phase.kind !== "result" && (
        <button
          type="button"
          className="text-center text-xs text-muted underline-offset-2 hover:underline"
          onClick={() => setPhase({ kind: "setup" })}
        >
          Cancel round and go back to players
        </button>
      )}

      <Link href="/" className="text-center text-sm text-muted hover:text-ink">
        ← Back to all games
      </Link>
    </div>
  );
}

interface SetupScreenProps {
  players: Player[];
  nameDraft: string;
  onNameDraft: (value: string) => void;
  onAdd: (event: FormEvent<HTMLFormElement>) => void;
  onRemove: (id: number) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  categoryIds: string[];
  onToggleCategory: (id: string) => void;
  onSelectAllCategories: () => void;
  imposterCount: number;
  maxImposterCount: number;
  onImposterCount: (count: number) => void;
  roundNumber: number;
  onResetScores: () => void;
  onStart: () => void;
  error: string | null;
}

function SetupScreen(props: SetupScreenProps) {
  const { players } = props;
  const hasScores = players.some((player) => player.score > 0);

  return (
    <>
      <Panel className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold">Players</h2>
          <span className="text-xs text-muted">
            {players.length} / {MAX_PLAYERS}
          </span>
        </div>
        <form onSubmit={props.onAdd} className="flex gap-2">
          <TextInput
            placeholder="Add a player name"
            maxLength={PLAYER_NAME_MAX}
            value={props.nameDraft}
            onChange={(event) => props.onNameDraft(event.target.value)}
            aria-label="Player name"
          />
          <Button type="submit" disabled={!props.nameDraft.trim()}>
            Add
          </Button>
        </form>
        {players.length === 0 ? (
          <p className="text-sm text-muted">Add everyone who&apos;s playing. Hints go around in this order.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {players.map((player, index) => (
              <li
                key={player.id}
                className="flex items-center gap-2 rounded-xl border border-line bg-surface-raised px-3 py-1.5"
              >
                <span className="w-5 text-xs text-muted">{index + 1}</span>
                <span className="flex-1 truncate font-semibold">{player.name}</span>
                {hasScores && <span className="text-xs text-muted">{player.score} pts</span>}
                <IconButton label={`Move ${player.name} up`} onClick={() => props.onMove(index, -1)} disabled={index === 0}>
                  ↑
                </IconButton>
                <IconButton
                  label={`Move ${player.name} down`}
                  onClick={() => props.onMove(index, 1)}
                  disabled={index === players.length - 1}
                >
                  ↓
                </IconButton>
                <IconButton label={`Remove ${player.name}`} onClick={() => props.onRemove(player.id)}>
                  ✕
                </IconButton>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold">Categories</h2>
          <button type="button" className="text-xs text-accent hover:underline" onClick={props.onSelectAllCategories}>
            {props.categoryIds.length === WORD_CATEGORIES.length ? "Clear all" : "Select all"}
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {WORD_CATEGORIES.map((category) => {
            const active = props.categoryIds.includes(category.id);
            return (
              <button
                key={category.id}
                type="button"
                onClick={() => props.onToggleCategory(category.id)}
                className={
                  "rounded-full border px-3 py-1.5 text-sm transition " +
                  (active ? "border-accent bg-accent/25 text-ink" : "border-line text-muted hover:border-accent")
                }
                aria-pressed={active}
              >
                {category.icon} {category.name}
              </button>
            );
          })}
        </div>
      </Panel>

      <Panel className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Imposters</h2>
          <p className="text-xs text-muted">
            {props.maxImposterCount > 1 ? `Up to ${props.maxImposterCount} with this many players.` : "Add 6+ players for 2 imposters."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <IconButton
            label="Fewer imposters"
            onClick={() => props.onImposterCount(Math.max(1, props.imposterCount - 1))}
            disabled={props.imposterCount <= 1}
          >
            −
          </IconButton>
          <span className="w-6 text-center text-xl font-bold">{props.imposterCount}</span>
          <IconButton
            label="More imposters"
            onClick={() => props.onImposterCount(Math.min(props.maxImposterCount, props.imposterCount + 1))}
            disabled={props.imposterCount >= props.maxImposterCount}
          >
            +
          </IconButton>
        </div>
      </Panel>

      {props.error && <p className="text-center text-sm text-danger">{props.error}</p>}
      <Button className="py-3 text-base" onClick={props.onStart} disabled={players.length < MIN_PLAYERS}>
        {players.length < MIN_PLAYERS
          ? `Add ${MIN_PLAYERS - players.length} more player${MIN_PLAYERS - players.length === 1 ? "" : "s"}`
          : props.roundNumber > 0
            ? "Start next round"
            : "Start round"}
      </Button>
      {hasScores && (
        <button type="button" className="text-center text-xs text-muted hover:underline" onClick={props.onResetScores}>
          Reset scores
        </button>
      )}

      <Panel>
        <h2 className="mb-2 text-lg font-bold">How to play</h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
          <li>Pass the phone around. Each player taps to see their card privately, then hides it.</li>
          <li>Everyone sees the secret word, except the imposter, who only sees the category.</li>
          <li>Take turns giving one-word hints. The imposter bluffs and tries to blend in.</li>
          <li>Vote out who you think the imposter is.</li>
          <li>If caught, the imposter gets one guess at the word to steal some points.</li>
        </ol>
        <p className="mt-3 text-xs text-muted">
          Scoring: imposter survives +2 · imposter caught but guesses the word +1 · imposter caught and misses, everyone
          else +1.
        </p>
      </Panel>
    </>
  );
}

interface RevealScreenProps {
  player: Player;
  isImposter: boolean;
  imposterCount: number;
  round: RoundSetup;
  showing: boolean;
  position: number;
  total: number;
  onShow: () => void;
  onHide: () => void;
}

function RevealScreen(props: RevealScreenProps) {
  const isLast = props.position === props.total;

  if (!props.showing) {
    return (
      <Panel className="flex flex-col items-center gap-4 py-10 text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">
          Card {props.position} of {props.total}
        </p>
        <div className="text-5xl">📱</div>
        <h2 className="text-2xl font-bold">Pass the phone to {props.player.name}</h2>
        <p className="text-sm text-muted">Make sure nobody else can see the screen.</p>
        <Button className="px-8 py-3 text-base" onClick={props.onShow}>
          I&apos;m {props.player.name}, show my card
        </Button>
      </Panel>
    );
  }

  return (
    <Panel
      className={
        "flex flex-col items-center gap-4 py-10 text-center animate-pop-in " +
        (props.isImposter ? "border-danger bg-danger/10" : "border-accent")
      }
    >
      <p className="text-sm text-muted">{props.player.name}, your card:</p>
      {props.isImposter ? (
        <>
          <div className="text-6xl">🕵️</div>
          <h2 className="text-3xl font-extrabold text-danger">You are the imposter!</h2>
          <p className="text-lg">
            Category: <span className="font-bold">{props.round.category.icon} {props.round.category.name}</span>
          </p>
          <p className="max-w-sm text-sm text-muted">
            You don&apos;t know the word. Listen to the hints, give a believable one, and don&apos;t get caught.
            {props.imposterCount > 1 && ` There are ${props.imposterCount} imposters this round.`}
          </p>
        </>
      ) : (
        <>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">The secret word is</p>
          <h2 className="text-4xl font-extrabold text-accent">{props.round.word}</h2>
          <p className="text-sm text-muted">
            Category: {props.round.category.icon} {props.round.category.name}
          </p>
          <p className="max-w-sm text-sm text-muted">
            Give hints that prove you know the word, without giving it away to the imposter.
          </p>
        </>
      )}
      <Button variant="secondary" className="px-8 py-3 text-base" onClick={props.onHide}>
        {isLast ? "Hide card and start hints" : "Hide card and pass on"}
      </Button>
    </Panel>
  );
}

function SecretWord({ word, category }: { word: string; category: string }) {
  return (
    <div className="rounded-xl border border-accent bg-accent/10 px-4 py-3 text-center">
      <p className="text-xs uppercase tracking-wider text-muted">The word was · {category}</p>
      <p className="text-3xl font-extrabold text-accent">{word}</p>
    </div>
  );
}

function Scoreboard({ players, points }: { players: Player[]; points: number[] }) {
  const ranked = players
    .map((player, index) => ({ ...player, gained: points[index] }))
    .sort((a, b) => b.score - a.score);
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-muted">Scores</h3>
      <ul className="flex flex-col gap-1">
        {ranked.map((player, rank) => (
          <li key={player.id} className="flex items-center gap-2 rounded-lg bg-surface-raised px-3 py-1.5 text-sm">
            <span className="w-5 text-muted">{rank + 1}</span>
            <span className="flex-1 font-semibold">{player.name}</span>
            {player.gained > 0 && <span className="text-success">+{player.gained}</span>}
            <span className="w-10 text-right font-bold">{player.score}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-sm text-muted transition hover:border-accent hover:text-ink disabled:opacity-30"
    >
      {children}
    </button>
  );
}
