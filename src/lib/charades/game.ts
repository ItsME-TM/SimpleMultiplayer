/** Pure helpers for Charades Rush (team pass-and-play on one device). */

import { randomInt, shuffle } from "@/lib/games/random";
import { WORD_CATEGORIES } from "@/lib/imposter/words";

export const MIN_TEAMS = 2;
export const MAX_TEAMS = 4;
export const TEAM_NAME_MAX = 16;
export const TURN_SECONDS_OPTIONS = [30, 60, 90] as const;
export const TURNS_PER_TEAM_OPTIONS = [3, 5, 8] as const;

export type ClueStyle = "act" | "describe";
export type ClueMode = ClueStyle | "mix";

export const CLUE_STYLE_INFO: Record<ClueStyle, { icon: string; label: string; rule: string }> = {
  act: { icon: "🎭", label: "Act it out", rule: "No talking, no sounds, no pointing at things." },
  describe: { icon: "🗣️", label: "Describe it", rule: "Talk, but never say the word or part of it." },
};

export const CLUE_MODE_OPTIONS: { mode: ClueMode; label: string }[] = [
  { mode: "act", label: "🎭 Act" },
  { mode: "describe", label: "🗣️ Describe" },
  { mode: "mix", label: "🎲 Mix" },
];

export interface Card {
  word: string;
  categoryIcon: string;
  style: ClueStyle;
}

/** A shuffled deck of every word in the chosen categories (all categories if none match). */
export function buildDeck(categoryIds: string[], mode: ClueMode): Card[] {
  const chosen = WORD_CATEGORIES.filter((category) => categoryIds.includes(category.id));
  const categories = chosen.length > 0 ? chosen : WORD_CATEGORIES;
  const cards = categories.flatMap((category) =>
    category.words.map((word) => ({
      word,
      categoryIcon: category.icon,
      style: mode === "mix" ? (randomInt(2) === 0 ? "act" : "describe") : mode,
    })),
  );
  return shuffle(cards);
}

/** Indexes of the team(s) with the top score. More than one means a tie. */
export function leadingTeams(scores: number[]): number[] {
  const best = Math.max(...scores);
  return scores.flatMap((score, index) => (score === best ? [index] : []));
}
