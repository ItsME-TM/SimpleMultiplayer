"use client";

import { useEffect, useRef, useState } from "react";
import { BoardFeedback } from "@/components/games/BoardFeedback";
import { haptic } from "@/components/games/feedback";
import { GameBoard } from "@/components/games/GameBoard";
import { GameOverCard } from "@/components/room/GameOverCard";
import { HowToPlay } from "@/components/room/HowToPlay";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { getGameInfo } from "@/lib/games/catalog";
import { SEAT_BORDER_CLASS, SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import { shownSeries, winnersOf } from "@/lib/games/shared";
import type { BaseGameState, GameEngine } from "@/lib/games/types";
import { getOfflineGame } from "@/lib/offline/games";
import {
  applyLocalMove,
  canUndo,
  currentSeat,
  isFinished,
  localRoom,
  rematchLocal,
  undoLocalMove,
  type LocalMatch,
} from "@/lib/offline/localMatch";
import { saveLocalMatch } from "@/lib/offline/matchStore";

type AnyEngine = GameEngine<BaseGameState, unknown>;

/** How long a dice roll or card flip shows as happening before its result. */
const REVEAL_MS = 550;

interface LocalGameProps {
  match: LocalMatch;
  onExit: () => void;
}

/** Plays a saved offline match on this phone: whoever's turn it is taps the board, then passes the phone on. */
export function LocalGame({ match, onExit }: LocalGameProps) {
  const game = getOfflineGame(match.gameType);
  const info = getGameInfo(match.gameType);
  const [engine, setEngine] = useState<{ type: string; engine: AnyEngine } | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [error, setError] = useState<{ text: string; key: number } | null>(null);
  const [pendingMove, setPendingMove] = useState<unknown>(null);
  const [confirmingRestart, setConfirmingRestart] = useState(false);
  const revealTimer = useRef(0);

  useEffect(() => {
    let cancelled = false;
    game
      ?.loadEngine()
      .then((loaded) => {
        if (!cancelled) setEngine({ type: match.gameType, engine: loaded });
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [game, match.gameType]);

  useEffect(() => () => window.clearTimeout(revealTimer.current), []);

  const turnSeat = currentSeat(match);
  const finished = isFinished(match);

  // A buzz when the phone should change hands.
  const lastTurn = useRef(turnSeat);
  useEffect(() => {
    if (turnSeat !== null && lastTurn.current !== null && turnSeat !== lastTurn.current) {
      haptic([15, 60, 15]);
    }
    lastTurn.current = turnSeat;
  }, [turnSeat]);

  const readyEngine = engine && engine.type === match.gameType ? engine.engine : null;
  const room = localRoom(match);
  const isBusy = pendingMove !== null;
  const names = match.names;
  const series = shownSeries(match.state, names.length);
  const winners = finished ? winnersOf(match.state.result) : [];

  function play(move: unknown) {
    if (!readyEngine || isBusy || finished) {
      return;
    }
    const outcome = applyLocalMove(match, readyEngine, move);
    if (!outcome.ok) {
      setError({ text: outcome.error, key: Date.now() });
      haptic(30);
      return;
    }
    setError(null);
    setConfirmingRestart(false);
    if (game?.revealsSlowly) {
      setPendingMove(move);
      revealTimer.current = window.setTimeout(() => {
        setPendingMove(null);
        saveLocalMatch(outcome.match);
      }, REVEAL_MS);
    } else {
      haptic(8);
      saveLocalMatch(outcome.match);
    }
  }

  function undo() {
    if (isBusy) return;
    setError(null);
    saveLocalMatch(undoLocalMove(match));
  }

  function playAgain() {
    if (!readyEngine) return;
    setError(null);
    setConfirmingRestart(false);
    saveLocalMatch(rematchLocal(match, readyEngine));
  }

  let statusLine;
  if (finished) {
    statusLine = <span>Game over</span>;
  } else if (turnSeat === null) {
    statusLine = <span>Your move</span>;
  } else {
    const name = <span className={SEAT_TEXT_CLASS[turnSeat]}>{names[turnSeat]}</span>;
    const goesAgain = match.lastMover === turnSeat;
    const handOver = match.lastMover !== null && !goesAgain;
    statusLine = (
      <span>
        {handOver ? "📱 Pass to " : ""}
        {name}
        {goesAgain ? " goes again!" : handOver ? "" : "'s turn"}
      </span>
    );
  }

  // Boards that turn to the player: still by default, with the first player's side at the bottom.
  const viewSeat = game?.canTurnBoard && !match.turnBoard ? match.state.startingSeat : undefined;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={onExit} className="rounded-lg px-2 py-1.5 text-sm font-semibold text-muted hover:text-ink">
          ← Offline games
        </button>
        <span className="rounded-full border border-line px-2.5 py-1 text-xs font-semibold text-muted">📴 No internet needed</span>
      </div>

      <div className="flex items-center gap-3">
        <span className="text-3xl" aria-hidden>
          {info.icon}
        </span>
        <div className="min-w-0">
          <h1 className="text-xl font-extrabold leading-tight sm:text-2xl">{info.name}</h1>
          <p className="text-xs text-muted">One phone · pass it round on each turn</p>
        </div>
      </div>

      <ul className={`grid gap-2 ${names.length <= 2 ? "grid-cols-2" : names.length === 3 ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-4"}`}>
        {names.map((name, seat) => {
          const isActive = seat === turnSeat;
          const isWinner = winners.includes(seat);
          return (
            <li
              key={seat}
              className={
                "flex items-center justify-between gap-2 rounded-xl border-2 bg-surface-raised px-3 py-2 transition " +
                (isActive || isWinner ? `${SEAT_BORDER_CLASS[seat]} shadow-lg` : "border-transparent opacity-80")
              }
            >
              <span className={`truncate font-semibold ${SEAT_TEXT_CLASS[seat]}`}>
                {isWinner ? "🏆 " : isActive ? "▶ " : ""}
                {name}
              </span>
              {series && <span className="shrink-0 text-xs font-bold text-muted">{series.wins[seat] ?? 0} won</span>}
            </li>
          );
        })}
      </ul>

      <Panel className="flex flex-col gap-3 sm:gap-5">
        <p key={`${match.version}-${turnSeat}`} aria-live="polite" className="animate-pop-in text-center text-base font-semibold sm:text-lg">
          {statusLine}
        </p>

        {error && (
          <p key={error.key} role="alert" className="animate-shake rounded-lg bg-danger/10 px-3 py-2 text-center text-sm text-danger">
            {error.text}
          </p>
        )}

        {loadError ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <p className="text-muted">This game didn&apos;t finish downloading before the internet went. Connect once and open it again.</p>
            <Button variant="secondary" onClick={() => window.location.reload()}>
              Try again
            </Button>
          </div>
        ) : !readyEngine ? (
          <p className="animate-pulse py-10 text-center text-muted">Setting up the board…</p>
        ) : (
          <BoardFeedback
            isPlaying={!finished}
            isMyMove={!finished}
            showCelebration={finished && winners.length > 0}
            onWaitTap={() => undefined}
          >
            <GameBoard
              key={`${match.gameType}-${match.gameNumber}`}
              room={room}
              mySeat={turnSeat}
              viewSeat={viewSeat}
              isSending={isBusy}
              privateView={null}
              pendingMove={pendingMove}
              onMove={play}
            />
          </BoardFeedback>
        )}

        {finished && <GameOverCard room={room} mySeat={null} />}

        <div className="flex flex-wrap items-center justify-center gap-2">
          {finished ? (
            <>
              <Button onClick={playAgain} disabled={!readyEngine}>
                Play again 🔁
              </Button>
              <Button variant="secondary" onClick={onExit}>
                Pick another game
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={undo} disabled={!canUndo(match) || isBusy}>
                ↩ Undo
              </Button>
              <Button
                variant="secondary"
                disabled={!readyEngine || isBusy}
                onClick={() => (confirmingRestart ? playAgain() : setConfirmingRestart(true))}
                className={confirmingRestart ? "border-danger text-danger" : ""}
              >
                {confirmingRestart ? "Tap again to restart" : "Restart"}
              </Button>
            </>
          )}
          {finished && canUndo(match) && (
            <button type="button" onClick={undo} className="w-full text-xs text-muted underline">
              Undo the last move
            </button>
          )}
        </div>

        {game?.canTurnBoard && (
          <label className="flex cursor-pointer items-center justify-center gap-2 text-sm text-muted">
            <input
              type="checkbox"
              className="size-4 accent-accent"
              checked={match.turnBoard}
              onChange={(event) => saveLocalMatch({ ...match, turnBoard: event.target.checked, version: match.version + 1 })}
            />
            Turn the board to face each player
          </label>
        )}
      </Panel>

      <HowToPlay key={match.gameType} gameType={match.gameType} />
    </div>
  );
}
