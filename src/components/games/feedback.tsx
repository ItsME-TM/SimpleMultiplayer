"use client";

import { useEffect, useState, type CSSProperties } from "react";

/** A short buzz on phones that support it (Android). Silently does nothing elsewhere. */
export function haptic(pattern: number | number[] = 10) {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Some browsers throw when vibration is blocked; feedback is optional.
    }
  }
}

/** Restarts a one-shot CSS animation on an element (used for "can't play there" shakes). */
export function replayAnimation(element: Element, className: string) {
  element.classList.remove(className);
  // Reading layout forces the browser to notice the removal, so re-adding restarts the animation.
  void (element as HTMLElement).offsetWidth;
  element.classList.add(className);
}

/**
 * The previous version of a board, so a board can animate what changed (flips, captures).
 * Uses the "store the previous prop in state" pattern, which is safe with the React compiler.
 * Returns null on the first render and whenever the board was not replaced.
 */
export function usePreviousBoard<T>(board: readonly T[]): readonly T[] | null {
  const [current, setCurrent] = useState(board);
  const [previous, setPrevious] = useState<readonly T[] | null>(null);
  if (board !== current) {
    setPrevious(current);
    setCurrent(board);
  }
  return previous;
}

const CONFETTI_COLORS = ["#22d3ee", "#facc15", "#ff8a6b", "#a78bfa", "#4ade80", "#f472b6"];
const CONFETTI_PIECES = Array.from({ length: 28 }, (_, index) => {
  // Deterministic spread so server and client render the same thing.
  const left = (index * 37) % 100;
  const drift = ((index * 53) % 40) - 20;
  return {
    left: `${left}%`,
    color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
    style: {
      "--x": `${drift}vw`,
      "--spin": `${360 + ((index * 97) % 540)}deg`,
      "--delay": `${(index % 7) * 0.08}s`,
      "--duration": `${1.8 + (index % 5) * 0.2}s`,
    } as CSSProperties,
    round: index % 3 === 0,
  };
});

/** A quick burst of confetti over the page. Hidden for people who prefer reduced motion. */
export function Celebration() {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setIsVisible(false), 3200);
    return () => window.clearTimeout(timer);
  }, []);

  if (!isVisible) {
    return null;
  }
  return (
    <div aria-hidden className="motion-confetti pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {CONFETTI_PIECES.map((piece, index) => (
        <span
          key={index}
          className={`animate-confetti absolute top-0 block h-2.5 w-1.5 ${piece.round ? "rounded-full" : "rounded-[1px]"}`}
          style={{ ...piece.style, left: piece.left, backgroundColor: piece.color }}
        />
      ))}
    </div>
  );
}
