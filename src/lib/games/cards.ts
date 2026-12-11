/**
 * Shared helpers for games played with a standard 52-card deck.
 * A card is a number 0-51: suit = Math.floor(card / 13), rank = card % 13 + 1 (1 = ace … 13 = king).
 */
export const CARD_SUITS = ["♠", "♥", "♦", "♣"] as const;
export const CARD_RANK_LABELS = ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
export const DECK_SIZE = 52;
export const SPADES = 0;
export const HEARTS = 1;
export const DIAMONDS = 2;
export const CLUBS = 3;

export function suitOf(card: number): number {
  return Math.floor(card / 13);
}

/** 1 = ace … 13 = king. */
export function rankOf(card: number): number {
  return (card % 13) + 1;
}

export function cardOf(suit: number, rank: number): number {
  return suit * 13 + rank - 1;
}

export function isRedSuit(suit: number): boolean {
  return suit === HEARTS || suit === DIAMONDS;
}

export function cardLabel(card: number): string {
  return `${CARD_RANK_LABELS[rankOf(card)]}${CARD_SUITS[suitOf(card)]}`;
}

export function fullDeck(): number[] {
  return Array.from({ length: DECK_SIZE }, (_, card) => card);
}

export function isCardNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value < DECK_SIZE;
}
