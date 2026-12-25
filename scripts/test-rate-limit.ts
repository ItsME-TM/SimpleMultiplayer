/** Checks the limit on opening rooms. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { clientAddress, takeSlot } from "../src/lib/server/rateLimit.ts";

test("allows the limit, refuses the next, and opens again after the window", () => {
  for (let i = 0; i < 3; i++) assert.equal(takeSlot("a", 3, 1000, i), true);
  assert.equal(takeSlot("a", 3, 1000, 10), false);
  assert.equal(takeSlot("b", 3, 1000, 10), true, "other addresses aren't affected");
  assert.equal(takeSlot("a", 3, 1000, 1001), true);
});

test("refused tries don't make the wait longer", () => {
  assert.equal(takeSlot("c", 1, 1000, 0), true);
  assert.equal(takeSlot("c", 1, 1000, 900), false);
  assert.equal(takeSlot("c", 1, 1000, 1000), true);
});

test("reads the first forwarded address", () => {
  assert.equal(clientAddress(new Request("https://x.test", { headers: { "x-forwarded-for": "1.2.3.4, 5.6.7.8" } })), "1.2.3.4");
  assert.equal(clientAddress(new Request("https://x.test")), "unknown");
});
