/** Pure round logic for Word Imposter (pass-and-play on one device). */

import { randomInt, shuffle } from "@/lib/games/random";
import { WORD_CATEGORIES, type WordCategory } from "./words";

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 20;
export const PLAYER_NAME_MAX = 16;

export interface RoundSetup {
  category: WordCategory;
  word: string;
  /** Indexes into the player list. */
  imposters: number[];
  /** Index of the player who gives the first hint. Hints then go around in list order. */
  firstPlayer: number;
}

/** How many imposters fit this many players. One for small groups, up to a third of the table. */
export function maxImposters(playerCount: number): number {
  return Math.max(1, Math.floor(playerCount / 3));
}

export function startRound(
  playerCount: number,
  categoryIds: string[],
  imposterCount: number,
  usedWords: Set<string>,
): RoundSetup {
  const pool = WORD_CATEGORIES.filter((category) => categoryIds.includes(category.id));
  const categories = pool.length > 0 ? pool : WORD_CATEGORIES;
  const category = categories[randomInt(categories.length)];

  const freshWords = category.words.filter((word) => !usedWords.has(word));
  const words = freshWords.length > 0 ? freshWords : category.words;
  const word = words[randomInt(words.length)];

  const count = Math.min(Math.max(1, imposterCount), maxImposters(playerCount));
  const seats = shuffle(Array.from({ length: playerCount }, (_, index) => index));

  return {
    category,
    word,
    imposters: seats.slice(0, count).sort((a, b) => a - b),
    firstPlayer: randomInt(playerCount),
  };
}

/** Players in hint order, starting from the round's first player. */
export function hintOrder(playerCount: number, firstPlayer: number): number[] {
  return Array.from({ length: playerCount }, (_, offset) => (firstPlayer + offset) % playerCount);
}

export type RoundOutcome = "imposter-escaped" | "imposter-caught" | "imposter-guessed";

/**
 * Points for a finished round.
 * - Imposter not voted out: each imposter +2.
 * - Imposter voted out but guesses the word: each imposter +1.
 * - Imposter voted out and misses the word: every other player +1.
 */
export function roundPoints(playerCount: number, imposters: number[], outcome: RoundOutcome): number[] {
  return Array.from({ length: playerCount }, (_, index) => {
    const isImposter = imposters.includes(index);
    if (outcome === "imposter-escaped") return isImposter ? 2 : 0;
    if (outcome === "imposter-guessed") return isImposter ? 1 : 0;
    return isImposter ? 0 : 1;
  });
}
