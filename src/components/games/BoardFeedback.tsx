"use client";

import { useEffect, useState, type PointerEvent, type ReactNode } from "react";
import { Celebration, haptic, replayAnimation } from "./feedback";

interface BoardFeedbackProps {
  children: ReactNode;
  /** True while this viewer is a seated player and the game is running. */
  isPlaying: boolean;
  /** True when the viewer is expected to act now (their turn, or their secret pick). */
  isMyMove: boolean;
  /** True once the game ended with this viewer (or, for spectators, anyone) winning. */
  showCelebration: boolean;
  /** Called when the viewer taps the board while it is not their move. */
  onWaitTap: () => void;
}

/**
 * Shared touch feedback around every game board:
 * - a soft glow and a buzz when it becomes your move,
 * - a shake (and buzz) on a tap that can't be played,
 * - confetti when you win.
 * Each board still draws its own move animations.
 */
export function BoardFeedback({ children, isPlaying, isMyMove, showCelebration, onWaitTap }: BoardFeedbackProps) {
  const [wasMyMove, setWasMyMove] = useState(isMyMove);
  const [turnStarts, setTurnStarts] = useState(0);
  if (wasMyMove !== isMyMove) {
    setWasMyMove(isMyMove);
    if (isMyMove) {
      setTurnStarts(turnStarts + 1);
    }
  }

  useEffect(() => {
    if (turnStarts > 0) {
      haptic([15, 60, 15]);
    }
  }, [turnStarts]);

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!isPlaying) {
      return;
    }
    const button = (event.target as Element).closest("button");
    if (!button || !(button as HTMLButtonElement).disabled) {
      return;
    }
    // A tap on a cell or button that can't be played right now.
    haptic(30);
    replayAnimation(button, "animate-shake");
    if (!isMyMove) {
      onWaitTap();
    }
  }

  return (
    <div className="relative" onPointerDownCapture={handlePointerDown}>
      {isPlaying && isMyMove && (
        <span
          aria-hidden
          className="animate-turn-glow pointer-events-none absolute -inset-2 rounded-3xl ring-2 ring-success/60 sm:-inset-3"
        />
      )}
      {children}
      {showCelebration && <Celebration />}
    </div>
  );
}
