"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { TextInput } from "@/components/ui/TextInput";
import {
  buildDeck,
  CLUE_MODE_OPTIONS,
  CLUE_STYLE_INFO,
  leadingTeams,
  MAX_TEAMS,
  MIN_TEAMS,
  TEAM_NAME_MAX,
  TURN_SECONDS_OPTIONS,
  TURNS_PER_TEAM_OPTIONS,
  type Card,
  type ClueMode,
} from "@/lib/charades/game";
import { WORD_CATEGORIES } from "@/lib/imposter/words";

interface CardResult {
  card: Card;
  got: boolean;
}

type Phase =
  | { kind: "setup" }
  | { kind: "ready"; turn: number }
  | { kind: "playing"; turn: number; deadline: number; card: Card; results: CardResult[] }
  | { kind: "summary"; turn: number; results: CardResult[] }
  | { kind: "final" };

const ALL_CATEGORY_IDS = WORD_CATEGORIES.map((category) => category.id);
const DEFAULT_TEAM_NAMES = ["Red Team", "Blue Team", "Green Team", "Gold Team"];
const TEAM_COLORS = ["text-seat-0", "text-seat-1", "text-success", "text-accent"];

function chipClass(isOn: boolean): string {
  return (
    "rounded-xl border px-3 py-2 text-sm font-semibold transition " +
    (isOn ? "border-accent bg-accent/20 text-ink" : "border-line bg-surface-raised text-muted hover:border-accent")
  );
}

export function CharadesGame() {
  const [teamNames, setTeamNames] = useState<string[]>(DEFAULT_TEAM_NAMES.slice(0, MIN_TEAMS));
  const [turnSeconds, setTurnSeconds] = useState<number>(60);
  const [turnsPerTeam, setTurnsPerTeam] = useState<number>(3);
  const [clueMode, setClueMode] = useState<ClueMode>("mix");
  const [categoryIds, setCategoryIds] = useState<string[]>(ALL_CATEGORY_IDS);
  const [scores, setScores] = useState<number[]>([]);
  const [deck, setDeck] = useState<Card[]>([]);
  const [phase, setPhase] = useState<Phase>({ kind: "setup" });
  const [error, setError] = useState<string | null>(null);

  const teamCount = teamNames.length;
  const totalTurns = teamCount * turnsPerTeam;

  /** Takes the top card, reshuffling a fresh deck when it runs out. */
  function drawCard(current: Card[]): { card: Card; rest: Card[] } {
    const pile = current.length > 0 ? current : buildDeck(categoryIds, clueMode);
    const [card, ...rest] = pile;
    setDeck(rest);
    return { card, rest };
  }

  function startGame() {
    const names = teamNames.map((name, index) => name.trim() || DEFAULT_TEAM_NAMES[index]);
    if (new Set(names.map((name) => name.toLowerCase())).size !== names.length) {
      setError("Give each team a different name.");
      return;
    }
    if (categoryIds.length === 0) {
      setError("Pick at least one category.");
      return;
    }
    setTeamNames(names);
    setScores(names.map(() => 0));
    setDeck(buildDeck(categoryIds, clueMode));
    setError(null);
    setPhase({ kind: "ready", turn: 0 });
  }

  function startTurn(turn: number) {
    const { card } = drawCard(deck);
    setPhase({ kind: "playing", turn, deadline: Date.now() + turnSeconds * 1000, card, results: [] });
  }

  function answer(got: boolean) {
    if (phase.kind !== "playing") return;
    const results = [...phase.results, { card: phase.card, got }];
    const { card } = drawCard(deck);
    setPhase({ ...phase, card, results });
  }

  function endTurn() {
    setPhase((current) => (current.kind === "playing" ? { kind: "summary", turn: current.turn, results: current.results } : current));
  }

  function confirmTurn() {
    if (phase.kind !== "summary") return;
    const team = phase.turn % teamCount;
    const points = phase.results.filter((result) => result.got).length;
    setScores(scores.map((score, index) => (index === team ? score + points : score)));
    const nextTurn = phase.turn + 1;
    setPhase(nextTurn < totalTurns ? { kind: "ready", turn: nextTurn } : { kind: "final" });
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5 pt-4">
      <div className="text-center">
        <div className="text-4xl">🎭</div>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Charades Rush</h1>
        <p className="mt-1 text-sm text-muted">
          One phone, two to four teams. Act out or describe as many words as you can before time runs out.
        </p>
      </div>

      {phase.kind === "setup" && (
        <Panel className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold">Teams</p>
            {teamNames.map((name, index) => (
              <div key={index} className="flex items-center gap-2">
                <span className={`text-lg ${TEAM_COLORS[index]}`}>●</span>
                <TextInput
                  aria-label={`Team ${index + 1} name`}
                  maxLength={TEAM_NAME_MAX}
                  value={name}
                  onChange={(event) => setTeamNames(teamNames.map((item, at) => (at === index ? event.target.value : item)))}
                />
                {teamCount > MIN_TEAMS && (
                  <button
                    type="button"
                    className="px-2 text-muted hover:text-danger"
                    aria-label={`Remove ${name || `team ${index + 1}`}`}
                    onClick={() => setTeamNames(teamNames.filter((_, at) => at !== index))}
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
            {teamCount < MAX_TEAMS && (
              <Button variant="secondary" onClick={() => setTeamNames([...teamNames, DEFAULT_TEAM_NAMES[teamCount]])}>
                + Add a team
              </Button>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold">How to give clues</p>
            <div className="flex flex-wrap gap-2">
              {CLUE_MODE_OPTIONS.map((option) => (
                <button key={option.mode} type="button" className={chipClass(clueMode === option.mode)} onClick={() => setClueMode(option.mode)}>
                  {option.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted">Mix gives each word its own style, so be ready to switch.</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <p className="text-sm font-semibold">Seconds per turn</p>
              <div className="flex flex-wrap gap-2">
                {TURN_SECONDS_OPTIONS.map((seconds) => (
                  <button key={seconds} type="button" className={chipClass(turnSeconds === seconds)} onClick={() => setTurnSeconds(seconds)}>
                    {seconds}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-sm font-semibold">Turns per team</p>
              <div className="flex flex-wrap gap-2">
                {TURNS_PER_TEAM_OPTIONS.map((turns) => (
                  <button key={turns} type="button" className={chipClass(turnsPerTeam === turns)} onClick={() => setTurnsPerTeam(turns)}>
                    {turns}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">Word categories</p>
              <button
                type="button"
                className="text-xs text-accent hover:underline"
                onClick={() => setCategoryIds(categoryIds.length === ALL_CATEGORY_IDS.length ? [] : ALL_CATEGORY_IDS)}
              >
                {categoryIds.length === ALL_CATEGORY_IDS.length ? "Clear all" : "Select all"}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {WORD_CATEGORIES.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  className={chipClass(categoryIds.includes(category.id))}
                  onClick={() =>
                    setCategoryIds(
                      categoryIds.includes(category.id)
                        ? categoryIds.filter((id) => id !== category.id)
                        : [...categoryIds, category.id],
                    )
                  }
                >
                  {category.icon} {category.name}
                </button>
              ))}
            </div>
          </div>

          {error && <p className="text-center text-sm text-danger">{error}</p>}
          <Button onClick={startGame}>Start game</Button>
        </Panel>
      )}

      {phase.kind === "ready" && (
        <Panel className="flex flex-col items-center gap-4 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
            Turn {phase.turn + 1} of {totalTurns}
          </p>
          <h2 className={`text-3xl font-extrabold ${TEAM_COLORS[phase.turn % teamCount]}`}>{teamNames[phase.turn % teamCount]}</h2>
          <p className="text-sm text-muted">
            Pick one player to give clues and hand them the phone. Only they look at the screen. Their teammates guess out
            loud. You have {turnSeconds} seconds.
          </p>
          <Button className="w-full" onClick={() => startTurn(phase.turn)}>
            I&apos;m the clue giver, start! ⏱️
          </Button>
          <TeamScores teamNames={teamNames} scores={scores} />
        </Panel>
      )}

      {phase.kind === "playing" && (
        <PlayingScreen
          key={phase.deadline}
          teamName={teamNames[phase.turn % teamCount]}
          teamColor={TEAM_COLORS[phase.turn % teamCount]}
          deadline={phase.deadline}
          card={phase.card}
          gotCount={phase.results.filter((result) => result.got).length}
          onAnswer={answer}
          onTimeUp={endTurn}
        />
      )}

      {phase.kind === "summary" && (
        <Panel className="flex flex-col gap-4">
          <div className="text-center">
            <div className="text-4xl">⏰</div>
            <h2 className="text-2xl font-bold">Time&apos;s up!</h2>
            <p className="text-sm text-muted">Tap a word to fix a mistake before the points are added.</p>
          </div>
          {phase.results.length === 0 ? (
            <p className="text-center text-muted">No words this turn.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {phase.results.map((result, index) => (
                <li key={index}>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between rounded-xl border border-line bg-surface-raised px-3 py-2 text-left"
                    onClick={() =>
                      setPhase({
                        ...phase,
                        results: phase.results.map((item, at) => (at === index ? { ...item, got: !item.got } : item)),
                      })
                    }
                  >
                    <span className={result.got ? "font-semibold" : "text-muted line-through"}>
                      {result.card.categoryIcon} {result.card.word}
                    </span>
                    <span>{result.got ? "✅" : "⏭️"}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className={`text-center text-lg font-bold ${TEAM_COLORS[phase.turn % teamCount]}`}>
            {teamNames[phase.turn % teamCount]} +{phase.results.filter((result) => result.got).length}
          </p>
          <Button onClick={confirmTurn}>{phase.turn + 1 < totalTurns ? "Next team" : "See the winner"}</Button>
        </Panel>
      )}

      {phase.kind === "final" && <FinalScreen teamNames={teamNames} scores={scores} onPlayAgain={startGame} onSetup={() => setPhase({ kind: "setup" })} />}

      {phase.kind !== "setup" && phase.kind !== "final" && (
        <button
          type="button"
          className="text-center text-xs text-muted underline-offset-2 hover:underline"
          onClick={() => setPhase({ kind: "setup" })}
        >
          End game and go back to settings
        </button>
      )}

      <Link href="/" className="text-center text-sm text-muted hover:text-ink">
        ← Back to all games
      </Link>
    </div>
  );
}

interface PlayingScreenProps {
  teamName: string;
  teamColor: string;
  deadline: number;
  card: Card;
  gotCount: number;
  onAnswer: (got: boolean) => void;
  onTimeUp: () => void;
}

function secondsLeft(deadline: number): number {
  return Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
}

function PlayingScreen({ teamName, teamColor, deadline, card, gotCount, onAnswer, onTimeUp }: PlayingScreenProps) {
  const [remaining, setRemaining] = useState(() => secondsLeft(deadline));
  const style = CLUE_STYLE_INFO[card.style];

  useEffect(() => {
    const timer = window.setInterval(() => {
      const left = secondsLeft(deadline);
      setRemaining(left);
      if (left === 0) {
        window.clearInterval(timer);
        navigator.vibrate?.(400);
        onTimeUp();
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [deadline, onTimeUp]);

  return (
    <Panel className="flex flex-col items-center gap-5 text-center">
      <div className="flex w-full items-center justify-between text-sm">
        <span className={`font-semibold ${teamColor}`}>{teamName}</span>
        <span className="font-semibold">✅ {gotCount}</span>
      </div>
      <div className={`text-5xl font-extrabold tabular-nums ${remaining <= 10 ? "animate-pulse text-danger" : ""}`}>{remaining}</div>
      <div key={card.word} className="animate-pop-in flex flex-col items-center gap-2">
        <span className="rounded-full bg-surface-raised px-3 py-1 text-sm font-semibold">
          {style.icon} {style.label}
        </span>
        <p className="text-4xl font-extrabold sm:text-5xl">
          {card.categoryIcon} {card.word}
        </p>
        <p className="text-xs text-muted">{style.rule}</p>
      </div>
      <div className="grid w-full grid-cols-2 gap-3">
        <Button variant="secondary" className="py-5 text-lg" onClick={() => onAnswer(false)}>
          ⏭️ Skip
        </Button>
        <Button className="py-5 text-lg" onClick={() => onAnswer(true)}>
          ✅ Got it
        </Button>
      </div>
    </Panel>
  );
}

function TeamScores({ teamNames, scores }: { teamNames: string[]; scores: number[] }) {
  return (
    <div className="flex flex-wrap justify-center gap-5">
      {teamNames.map((name, index) => (
        <div key={name} className="text-center">
          <div className={`text-2xl font-bold ${TEAM_COLORS[index]}`}>{scores[index] ?? 0}</div>
          <div className="text-xs text-muted">{name}</div>
        </div>
      ))}
    </div>
  );
}

interface FinalScreenProps {
  teamNames: string[];
  scores: number[];
  onPlayAgain: () => void;
  onSetup: () => void;
}

function FinalScreen({ teamNames, scores, onPlayAgain, onSetup }: FinalScreenProps) {
  const leaders = leadingTeams(scores);
  return (
    <Panel className="flex flex-col items-center gap-4 text-center">
      <div className="text-5xl">{leaders.length > 1 ? "🤝" : "🏆"}</div>
      <h2 className="text-2xl font-bold">
        {leaders.length > 1 ? `It's a tie: ${leaders.map((index) => teamNames[index]).join(" & ")}!` : `${teamNames[leaders[0]]} wins!`}
      </h2>
      <TeamScores teamNames={teamNames} scores={scores} />
      <div className="grid w-full grid-cols-2 gap-2">
        <Button variant="secondary" onClick={onSetup}>
          Change settings
        </Button>
        <Button onClick={onPlayAgain}>Play again</Button>
      </div>
    </Panel>
  );
}
