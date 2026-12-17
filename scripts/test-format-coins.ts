/** Checks the short coin amounts in the header. Run with: npm run test:coins */
import assert from "node:assert/strict";
import { test } from "node:test";
import { formatCoinsFull, formatCoinsShort } from "../src/lib/format/coins.ts";

test("small amounts stay exact", () => {
  assert.equal(formatCoinsShort(0), "0");
  assert.equal(formatCoinsShort(30), "30");
  assert.equal(formatCoinsShort(999), "999");
  assert.equal(formatCoinsShort(9_999), "9,999");
});

test("thousands get K, with one decimal below 100K", () => {
  assert.equal(formatCoinsShort(10_000), "10K");
  assert.equal(formatCoinsShort(12_345), "12.3K");
  assert.equal(formatCoinsShort(99_999), "99.9K");
  assert.equal(formatCoinsShort(100_000), "100K");
  assert.equal(formatCoinsShort(211_015), "211K");
  assert.equal(formatCoinsShort(999_999), "999K");
});

test("millions and billions", () => {
  assert.equal(formatCoinsShort(1_000_000), "1M");
  assert.equal(formatCoinsShort(1_250_000), "1.2M");
  assert.equal(formatCoinsShort(45_600_000), "45.6M");
  assert.equal(formatCoinsShort(3_400_000_000), "3.4B");
});

test("never rounds up, and odd input stays safe", () => {
  assert.equal(formatCoinsShort(19_999), "19.9K");
  assert.equal(formatCoinsShort(1_999_999), "1.9M");
  assert.equal(formatCoinsShort(12.9), "12");
  assert.equal(formatCoinsShort(Number.NaN), "0");
  assert.equal(formatCoinsShort(-12_345), "-12.3K");
});

test("full amount keeps every digit", () => {
  assert.equal(formatCoinsFull(211_015), "211,015");
  assert.equal(formatCoinsFull(30), "30");
});
