"use client";

import { useEffect, useState, type CSSProperties, type SyntheticEvent } from "react";
import { SPLASH_DONE_ATTRIBUTE, SPLASH_SHIELD_ATTRIBUTE } from "@/lib/splash";

/** Total length of the intro, matching the CSS timeline in globals.css (.sm-splash). */
const SPLASH_MS = 1750;
const REDUCED_MOTION_MS = 700;
/**
 * How long taps are ignored after the intro is gone. A tap that skips the intro can still be
 * down when the intro disappears; without this its click lands on whatever is underneath (the
 * name or room code box) and the phone's keyboard pops up over the intro.
 */
const TAP_SHIELD_MS = 450;

/** Stops a tap on the intro from turning into a click or focus on the page below it. */
function swallow(event: SyntheticEvent) {
  if (event.cancelable) {
    event.preventDefault();
  }
  event.stopPropagation();
}

const FIRST_WORD = "Simple";
const SECOND_WORD = "Multiplayer";

/** Pip spots on the die face (viewBox units): the face is centred on (56, 53), pips 26 apart. */
const PIP: Record<string, [number, number]> = {
  tl: [30, 27],
  tr: [82, 27],
  ml: [30, 53],
  c: [56, 53],
  mr: [82, 53],
  bl: [30, 79],
  br: [82, 79],
};

/** Faces the die flicks through while it rolls, then the 5 it lands on (the app icon's face). */
const FACES: { key: string; pips: string[] }[] = [
  { key: "2", pips: ["tr", "bl"] },
  { key: "6", pips: ["tl", "tr", "ml", "mr", "bl", "br"] },
  { key: "3", pips: ["tr", "c", "bl"] },
  { key: "5", pips: ["tl", "tr", "c", "bl", "br"] },
];

/** Confetti in the seat colours that bursts out when the die lands: angle (deg), distance (px), colour. */
const CONFETTI: [number, number, string][] = [
  [-90, 118, "#ff8a6b"],
  [-54, 104, "#22d3ee"],
  [-18, 122, "#a78bfa"],
  [18, 100, "#34d399"],
  [54, 116, "#fbbf24"],
  [90, 96, "#f472b6"],
  [126, 114, "#60a5fa"],
  [162, 104, "#ff8a6b"],
  [198, 122, "#a3e635"],
  [234, 100, "#a78bfa"],
];

/**
 * Animated intro shown over the site while it loads. It is server-rendered and driven by CSS, so it
 * starts on the very first frame (before React loads) and the page keeps loading underneath it.
 * Its first frame matches the iPhone launch image: the die alone, centred on the page colour.
 * Tap anywhere to skip. With "Reduce Motion" on, it is a short, still fade.
 */
export function SplashScreen() {
  const [state, setState] = useState<"playing" | "leaving" | "gone">("playing");

  useEffect(() => {
    const alreadySeen = document.documentElement.getAttribute("data-splash") === "off";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const delay = alreadySeen ? 0 : reduced ? REDUCED_MOTION_MS : SPLASH_MS;
    const timer = window.setTimeout(() => setState("gone"), delay);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (state !== "leaving") return;
    const timer = window.setTimeout(() => setState("gone"), 260);
    return () => window.clearTimeout(timer);
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (state !== "gone" || root.getAttribute("data-splash") === "off") return;
    root.setAttribute(SPLASH_SHIELD_ATTRIBUTE, "");
    // If anything took focus while the intro covered the page, let it go so no keyboard opens.
    const focused = document.activeElement;
    if (focused instanceof HTMLInputElement || focused instanceof HTMLTextAreaElement) {
      focused.blur();
    }
    const timer = window.setTimeout(() => {
      root.removeAttribute(SPLASH_SHIELD_ATTRIBUTE);
      root.setAttribute(SPLASH_DONE_ATTRIBUTE, "");
    }, TAP_SHIELD_MS);
    return () => {
      window.clearTimeout(timer);
      root.removeAttribute(SPLASH_SHIELD_ATTRIBUTE);
      root.setAttribute(SPLASH_DONE_ATTRIBUTE, "");
    };
  }, [state]);

  if (state === "gone") return null;

  const letters = (word: string, accent: boolean, offset: number) =>
    word.split("").map((letter, i) => (
      <span
        key={`${word}-${i}`}
        className={accent ? "sm-splash-letter sm-splash-accent" : "sm-splash-letter"}
        style={{ animationDelay: `${640 + (offset + i) * 20}ms` }}
      >
        {letter}
      </span>
    ));

  return (
    <div
      className="sm-splash"
      data-leaving={state === "leaving" ? "" : undefined}
      aria-hidden="true"
      onPointerDown={() => setState((current) => (current === "playing" ? "leaving" : current))}
      onTouchEnd={swallow}
      onMouseDown={swallow}
      onClick={swallow}
    >
      <div className="sm-splash-glow" />
      <div className="sm-splash-group">
        <div className="sm-splash-mark">
          <span className="sm-splash-ring" />
          {CONFETTI.map(([angle, distance, colour], index) => {
            const radians = (angle * Math.PI) / 180;
            const style = {
              "--dx": `${Math.round(Math.cos(radians) * distance)}px`,
              "--dy": `${Math.round(Math.sin(radians) * distance)}px`,
              "--spin": `${index % 2 ? 220 : -200}deg`,
              background: colour,
            } as CSSProperties;
            return (
              <span
                key={index}
                className={index % 3 === 0 ? "sm-splash-confetti sm-splash-confetti-square" : "sm-splash-confetti"}
                style={style}
              />
            );
          })}
          <svg viewBox="0 0 112 112" width="112" height="112" className="sm-splash-die">
            <rect x="8" y="11" width="96" height="96" rx="22" fill="#06b6d4" />
            <rect x="8" y="5" width="96" height="96" rx="22" fill="#22d3ee" />
            {FACES.map((face) => (
              <g key={face.key} className={`sm-splash-face sm-splash-face-${face.key}`} fill="#032029">
                {face.pips.map((pip) => (
                  <circle key={pip} cx={PIP[pip][0]} cy={PIP[pip][1]} r="9" />
                ))}
              </g>
            ))}
          </svg>
        </div>
        <div className="sm-splash-word">
          {letters(FIRST_WORD, false, 0)}
          <span className="sm-splash-space" />
          {letters(SECOND_WORD, true, FIRST_WORD.length)}
        </div>
        <p className="sm-splash-tagline">Play live with friends</p>
      </div>
    </div>
  );
}
