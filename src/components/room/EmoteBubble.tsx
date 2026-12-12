import type { CSSProperties } from "react";
import type { StoreItem } from "@/lib/store/catalog";

/** Where each burst particle flies (px from the icon) and when it leaves. Fixed so every client sees the same burst. */
const BURST = [
  { dx: -46, dy: -34, rot: -40, delay: 0.15 },
  { dx: 44, dy: -40, rot: 35, delay: 0.2 },
  { dx: -60, dy: 4, rot: -20, delay: 0.3 },
  { dx: 58, dy: 10, rot: 25, delay: 0.35 },
  { dx: -24, dy: -58, rot: -10, delay: 0.45 },
  { dx: 26, dy: -60, rot: 15, delay: 0.55 },
  { dx: -40, dy: 30, rot: 40, delay: 0.7 },
  { dx: 42, dy: 34, rot: -30, delay: 0.8 },
];

interface EmoteBubbleProps {
  emote: StoreItem;
  /** Screen-reader text, e.g. "Sam: Nice one!". */
  label: string;
  className?: string;
}

/**
 * An emote as everyone sees it: the bubble pops in, the icon does its own move, and its particles
 * burst out. Remount (change the React key) to play it again. Lasts 3.5s, like useRoomEmotes.
 */
export function EmoteBubble({ emote, label, className = "" }: EmoteBubbleProps) {
  const particles = emote.particles ?? [];

  return (
    <div
      role="status"
      aria-label={label}
      className={
        "animate-emote-pop pointer-events-none flex items-center gap-1.5 rounded-2xl border border-line bg-page px-3 py-1.5 " +
        `whitespace-nowrap shadow-xl ${className}`
      }
    >
      <span className="relative inline-flex text-3xl">
        <span className={`emote-glyph emote-fx-${emote.fx ?? "wiggle"}`}>{emote.icon}</span>
        {particles.length > 0 &&
          BURST.map((spot, index) => (
            <span
              key={index}
              aria-hidden
              className="emote-particle"
              style={
                {
                  "--dx": `${spot.dx}px`,
                  "--dy": `${spot.dy}px`,
                  "--rot": `${spot.rot}deg`,
                  "--delay": `${spot.delay}s`,
                } as CSSProperties
              }
            >
              {particles[index % particles.length]}
            </span>
          ))}
      </span>
      <span className="text-sm font-bold">{emote.detail}</span>
    </div>
  );
}
