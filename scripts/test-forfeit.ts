/** Checks giving up, leaving and timeout claims. Run with: npm run test:forfeit */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  canEndWithoutResult,
  canForfeit,
  checkTimeoutClaim,
  describeForfeit,
  forfeitedState,
  lastMoveAt,
  seatsWaitedOn,
  TIMEOUT_MS,
} from "../src/lib/games/forfeit.ts";
import type { BaseGameState } from "../src/lib/games/types.ts";

const ongoing = { status: "ongoing", winnerSeat: null } as const;

function turnGame(turnSeat: number | null, extra: Record<string, unknown> = {}): BaseGameState {
  return { result: { ...ongoing }, startingSeat: 0, turnSeat, ...extra } as BaseGameState;
}

function pickGame(hasChosen: boolean[]): BaseGameState {
  return { result: { ...ongoing }, startingSeat: 0, round: 1, hasChosen } as BaseGameState;
}

const START = 1_000_000;

test("turn games wait on the seat whose turn it is", () => {
  assert.deepEqual(seatsWaitedOn(turnGame(0), 2), [0]);
  assert.deepEqual(seatsWaitedOn(turnGame(1), 2), [1]);
});

test("pick-at-once games wait on whoever hasn't picked", () => {
  assert.deepEqual(seatsWaitedOn(pickGame([true, false]), 2), [1]);
  assert.deepEqual(seatsWaitedOn(pickGame([false, false]), 2), [0, 1]);
  assert.equal(seatsWaitedOn(pickGame([true, true]), 2), null);
});

test("setup phases fall back to the ready flags", () => {
  // Hidden Fleet: no turn while ships are being placed.
  assert.deepEqual(seatsWaitedOn(turnGame(null, { ready: [false, true] }), 2), [0]);
  // Number Duel: picking secret numbers.
  assert.deepEqual(seatsWaitedOn(turnGame(null, { hasPicked: [true, false] }), 2), [1]);
});

test("games that can't tell who they wait on, or are over, give null", () => {
  assert.equal(seatsWaitedOn({ result: { ...ongoing }, startingSeat: 0 }, 2), null);
  assert.equal(seatsWaitedOn({ result: { status: "win", winnerSeat: 0 }, startingSeat: 0, turnSeat: 1 } as BaseGameState, 2), null);
});

test("only two-player games can be forfeited", () => {
  assert.equal(canForfeit(2), true);
  assert.equal(canForfeit(3), false);
  assert.equal(canForfeit(6), false);
});

test("a forfeit hands the win to the other seat and keeps the rest of the state", () => {
  const before = turnGame(0, { board: [1, 2, 3], series: { wins: [2, 1], draws: 0 } });
  const after = forfeitedState(before, 0, "resigned");
  assert.deepEqual(after.result, { status: "win", winnerSeat: 1, forfeit: { seat: 0, kind: "resigned" } });
  assert.deepEqual((after as BaseGameState & { board: number[] }).board, [1, 2, 3]);
  assert.deepEqual(after.series, { wins: [2, 1], draws: 0 });
  assert.equal(forfeitedState(before, 1, "left").result.winnerSeat, 0);
  assert.equal(before.result.status, "ongoing", "the old state is not changed");
});

test("the win can be claimed only after the other player stalls for the full time", () => {
  const state = turnGame(1);
  const early = checkTimeoutClaim(state, 0, 2, START, START + TIMEOUT_MS - 30_000);
  assert.equal(early.ok, false);
  assert.ok(!early.ok && early.remainingMs === 30_000);
  assert.ok(!early.ok && early.error.includes("30 seconds"));

  assert.deepEqual(checkTimeoutClaim(state, 0, 2, START, START + TIMEOUT_MS), { ok: true, loserSeat: 1 });
});

test("nobody can claim while it's their own move", () => {
  const result = checkTimeoutClaim(turnGame(0), 0, 2, START, START + TIMEOUT_MS * 10);
  assert.deepEqual(result, { ok: false, error: "It's your move." });
  // Both still have to pick: the claimer is one of them.
  assert.equal(checkTimeoutClaim(pickGame([false, false]), 1, 2, START, START + TIMEOUT_MS * 10).ok, false);
  // Only the other player still has to pick.
  assert.deepEqual(checkTimeoutClaim(pickGame([false, true]), 1, 2, START, START + TIMEOUT_MS), { ok: true, loserSeat: 0 });
});

test("bigger games, finished games and unknown waits can't be claimed", () => {
  assert.equal(checkTimeoutClaim(turnGame(1), 0, 3, START, START + TIMEOUT_MS).ok, false);
  const over = { result: { status: "draw", winnerSeat: null }, startingSeat: 0, turnSeat: 1 } as BaseGameState;
  assert.equal(checkTimeoutClaim(over, 0, 2, START, START + TIMEOUT_MS).ok, false);
  assert.equal(checkTimeoutClaim({ result: { ...ongoing }, startingSeat: 0 }, 0, 2, START, START + TIMEOUT_MS).ok, false);
});

test("game-over lines read naturally", () => {
  assert.equal(describeForfeit("resigned", "Alex"), "Alex gave up.");
  assert.equal(describeForfeit("resigned", "You"), "You gave up.");
  assert.equal(describeForfeit("left", "Sam"), "Sam left the room.");
  assert.equal(describeForfeit("timed-out", "Sam"), "Sam stopped moving for 3 minutes, so the win was claimed.");
});

test("a ranked two-player game can't be stopped without a result", () => {
  assert.equal(canEndWithoutResult(turnGame(0), 2, true), false);
  assert.equal(canEndWithoutResult(pickGame([true, false]), 2, true), false);
  assert.equal(canEndWithoutResult(turnGame(0), 2, false), true, "guests can stop any time");
  assert.equal(canEndWithoutResult(turnGame(0), 4, true), true, "bigger games have no single winner");
  assert.equal(canEndWithoutResult(turnGame(null), 2, true), true, "nobody could claim the win here");
});

test("the claim timer counts from the last move, not from the room's last save", () => {
  const state = { result: { status: "ongoing" }, startingSeat: 0, turnSeat: 1, movedAt: 1_000 } as unknown as BaseGameState;
  assert.equal(lastMoveAt(state, "2026-12-31T10:00:00.000Z"), 1_000);
  const older = { result: { status: "ongoing" }, startingSeat: 0, turnSeat: 1 } as unknown as BaseGameState;
  assert.equal(lastMoveAt(older, "2026-12-31T10:00:00.000Z"), Date.parse("2026-12-31T10:00:00.000Z"));
});
