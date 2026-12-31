/** Checks the rule fixes from the Dec 31 bug review. Runs with the other tests: npm test */
import assert from "node:assert/strict";
import { test } from "node:test";
import { chessEngine } from "../src/lib/games/chess.ts";
import { colorFloodEngine } from "../src/lib/games/colorFlood.ts";
import { connectFourEngine } from "../src/lib/games/connectFour.ts";
import { memoryMatchEngine } from "../src/lib/games/memoryMatch.ts";
import { pigEngine } from "../src/lib/games/pig.ts";
import type { BaseGameState, GameEngine } from "../src/lib/games/types.ts";
import { applyLocalMove, canUndo, startLocalMatch } from "../src/lib/offline/localMatch.ts";

type AnyEngine = GameEngine<BaseGameState, unknown>;
const ongoing = { status: "ongoing", winnerSeat: null };

test("Color Flood keeps going while unclaimed squares can still be reached", () => {
  const colors: number[] = [];
  const owners: (0 | 1 | null)[] = [];
  for (let row = 0; row < 10; row++) {
    for (let column = 0; column < 10; column++) {
      owners.push(column === 0 ? 0 : column === 9 ? 1 : null);
      colors.push(column === 0 ? 0 : column === 9 ? 1 : column === 1 ? 1 : column === 8 ? 2 : 3);
    }
  }
  // Seat 0 picks 2: now both borders are the other player's color, but they'll change next turn.
  const state = { colors, owners, playerColors: [0, 1], turnSeat: 0, startingSeat: 0, result: ongoing };
  const outcome = colorFloodEngine.applyMove(state as never, {}, 0, { color: 2 });
  assert.ok(outcome.ok);
  assert.equal(outcome.state.result.status, "ongoing");
});

const square = (name: string) => (8 - Number(name[1])) * 8 + (name.charCodeAt(0) - 97);

test("Chess sees a threefold repetition that starts right after a two-square pawn move", () => {
  let { state } = chessEngine.createInitialState(0, 2);
  for (const move of ["e2e4", "g8f6", "g1f3", "f6g8", "f3g1", "g8f6", "g1f3", "f6g8", "f3g1"]) {
    const outcome = chessEngine.applyMove(state, {}, state.turnSeat, { from: square(move.slice(0, 2)), to: square(move.slice(2)) });
    assert.ok(outcome.ok, move);
    state = outcome.state;
  }
  assert.equal(state.result.status, "draw");
  assert.equal(state.endReason, "repetition");
});

test("Chess calls king and bishop against king and bishop on the same color a draw", () => {
  const { state } = chessEngine.createInitialState(0, 2);
  const board = Array(64).fill(null);
  board[square("e1")] = "wK";
  board[square("e8")] = "bK";
  board[square("c1")] = "wB"; // dark square
  board[square("h6")] = "bB"; // dark square
  board[square("a7")] = "bB"; // dark square, will move
  const position = { ...state, board, castling: { wK: false, wQ: false, bK: false, bQ: false }, enPassant: null, positionCounts: {}, turnSeat: 1 };
  // Black's bishop takes nothing and stays on dark squares: only same-colored bishops remain.
  const outcome = chessEngine.applyMove(position as never, {}, 1, { from: square("a7"), to: square("b8") });
  assert.ok(outcome.ok);
  assert.equal(outcome.state.endReason, "material");
});

test("Offline Undo can't take back a dice roll or a peek at a hidden card", () => {
  const pig = startLocalMatch(pigEngine as unknown as AnyEngine, "pig", ["A", "B"]);
  const rolled = applyLocalMove(pig, pigEngine as unknown as AnyEngine, { action: "roll" });
  assert.ok(rolled.ok);
  assert.equal(canUndo(rolled.match), false);

  const memory = startLocalMatch(memoryMatchEngine as unknown as AnyEngine, "memory-match", ["A", "B"]);
  const flipped = applyLocalMove(memory, memoryMatchEngine as unknown as AnyEngine, { card: 0 });
  assert.ok(flipped.ok);
  assert.equal(canUndo(flipped.match), false);

  const four = startLocalMatch(connectFourEngine as unknown as AnyEngine, "connect-four", ["A", "B"]);
  const dropped = applyLocalMove(four, connectFourEngine as unknown as AnyEngine, { column: 3 });
  assert.ok(dropped.ok);
  assert.equal(canUndo(dropped.match), true);
});
