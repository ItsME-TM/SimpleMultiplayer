/**
 * Coin amounts, written short enough for the phone header.
 * No imports, so scripts/test-format-coins.ts can load it directly.
 */

const GROUPED = new Intl.NumberFormat("en-US");

const STEPS = [
  { size: 1_000_000_000, suffix: "B" },
  { size: 1_000_000, suffix: "M" },
  { size: 1_000, suffix: "K" },
] as const;

/**
 * Short form for tight spots: 9,999 stays as is, then 12.3K, 211K, 1.2M, 3.4B.
 * Rounds down, so the header never shows more coins than the player has
 * (99,999 reads 99.9K, not 100K).
 */
export function formatCoinsShort(coins: number): string {
  if (!Number.isFinite(coins)) {
    return "0";
  }
  const sign = coins < 0 ? "-" : "";
  const value = Math.floor(Math.abs(coins));
  if (value < 10_000) {
    return sign + GROUPED.format(value);
  }
  for (const { size, suffix } of STEPS) {
    if (value >= size) {
      const whole = value / size;
      // One decimal below 100 of a unit (12.3K, 1.2M), none above (211K).
      const shown = whole < 100 ? Math.floor(whole * 10) / 10 : Math.floor(whole);
      return `${sign}${shown}${suffix}`;
    }
  }
  return sign + GROUPED.format(value);
}

/** The exact amount with thousands separators, for titles and screen readers: 211,015. */
export function formatCoinsFull(coins: number): string {
  return GROUPED.format(Number.isFinite(coins) ? Math.floor(coins) : 0);
}
