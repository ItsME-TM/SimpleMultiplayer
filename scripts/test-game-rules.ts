/** Checks every game engine for safety, and the rules of the best-known games. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { getGameInfo, maxPlayersOf, minPlayersOf } from "../src/lib/games/catalog.ts";
import { getGameEngine } from "../src/lib/games/engines.ts";
import { GAME_RULES } from "../src/lib/games/rules.ts";
import type { BaseGameState, GameType } from "../src/lib/games/types.ts";

type AnyState = BaseGameState & Record<string, unknown>;
const GAMES = Object.keys(GAME_RULES) as GameType[];
const BAD_MOVES: unknown[] = [null, undefined, 0, "x", [], {}, { cell: -1 }, { cell: 1e9 }, { cell: 1.5 }, { cell: "0" }, { from: 0, to: 9999 }, { type: "nope" }, { column: null }];

/** Plays moves in turn from the opening position. Every one must be allowed. */
function play(gameType: GameType, moves: unknown[], startingSeat = 0): AnyState {
  const engine = getGameEngine(gameType);
  let { state, secret } = engine.createInitialState(startingSeat, 2);
  for (const move of moves) {
    const seat = (state as AnyState).turnSeat as number;
    const outcome = engine.applyMove(state, secret, seat, move);
    assert.ok(outcome.ok, `${gameType} refused ${JSON.stringify(move)}: ${outcome.ok ? "" : outcome.error}`);
    ({ state, secret } = outcome);
  }
  return state as AnyState;
}

for (const gameType of GAMES) {
  test(`${gameType}: starts, and survives nonsense moves`, () => {
    const engine = getGameEngine(gameType);
    const info = getGameInfo(gameType);
    for (const players of new Set([minPlayersOf(info), maxPlayersOf(info)])) {
      const { state, secret } = engine.createInitialState(players - 1, players);
      assert.equal(state.result.status, "ongoing");
      const before = JSON.stringify([state, secret]);
      for (let seat = 0; seat < players; seat++) {
        for (const move of BAD_MOVES) {
          const outcome = engine.applyMove(state, secret, seat, move);
          if (!outcome.ok) assert.ok(outcome.error.length > 0);
        }
      }
      assert.equal(JSON.stringify([state, secret]), before, "a move must never change the state it was given");
    }
  });
}

test("a turn game refuses the player whose turn it isn't", () => {
  const checks: [GameType, unknown][] = [
    ["tic-tac-toe", { cell: 0 }],
    ["connect-four", { column: 0 }],
    ["last-stick", { row: 0, count: 1 }],
  ];
  for (const [gameType, move] of checks) {
    const engine = getGameEngine(gameType);
    const { state, secret } = engine.createInitialState(0, 2);
    assert.equal(engine.applyMove(state, secret, 1, move).ok, false, gameType);
  }
});

test("tic-tac-toe: three in a row wins, a full board draws, and nothing goes on after", () => {
  const won = play("tic-tac-toe", [0, 3, 1, 4, 2].map((cell) => ({ cell })));
  assert.deepEqual([won.result.status, won.result.winnerSeat], ["win", 0]);
  assert.equal(getGameEngine("tic-tac-toe").applyMove(won, {}, 1, { cell: 8 }).ok, false);
  const drawn = play("tic-tac-toe", [0, 1, 2, 4, 3, 5, 7, 6, 8].map((cell) => ({ cell })));
  assert.equal(drawn.result.status, "draw");
});

test("connect four: four in a column or a row wins, and a full column is refused", () => {
  assert.equal(play("connect-four", [0, 1, 0, 1, 0, 1, 0].map((column) => ({ column }))).result.winnerSeat, 0);
  assert.equal(play("connect-four", [0, 0, 1, 1, 2, 2, 3].map((column) => ({ column }))).result.winnerSeat, 0);
  const engine = getGameEngine("connect-four");
  const full = play("connect-four", [0, 0, 0, 0, 0, 0].map((column) => ({ column })));
  assert.equal(engine.applyMove(full, {}, full.turnSeat as number, { column: 0 }).ok, false);
});

test("last stick: whoever takes the last one loses", () => {
  const over = play("last-stick", [{ row: 3, count: 7 }, { row: 2, count: 5 }, { row: 1, count: 3 }, { row: 0, count: 1 }]);
  assert.deepEqual([over.result.status, over.result.winnerSeat], ["win", 0]);
});

test("rock paper scissors: a pick stays hidden until both have picked", () => {
  const engine = getGameEngine("rock-paper-scissors");
  const start = engine.createInitialState(0, 2);
  const first = engine.applyMove(start.state, start.secret, 0, { choice: "rock" });
  assert.ok(first.ok);
  assert.doesNotMatch(JSON.stringify(first.state), /rock/);
  assert.equal(engine.applyMove(first.state, first.secret, 0, { choice: "paper" }).ok, false, "no second pick");
  const second = engine.applyMove(first.state, first.secret, 1, { choice: "scissors" });
  assert.ok(second.ok);
  assert.deepEqual((second.state as AnyState).scores, [1, 0]);
});

test("reversi: a move must flip something", () => {
  const engine = getGameEngine("reversi");
  const { state, secret } = engine.createInitialState(0, 2);
  assert.equal(engine.applyMove(state, secret, 0, { cell: 0 }).ok, false);
  const openings = Array.from({ length: 64 }, (_, cell) => engine.applyMove(state, secret, 0, { cell })).filter((o) => o.ok);
  assert.equal(openings.length, 4);
});

/** "e2" -> the board index: a8 is 0, h1 is 63. */
const square = (name: string) => (8 - Number(name[1])) * 8 + "abcdefgh".indexOf(name[0]);
const chessMoves = (text: string) => text.split(" ").map((move) => ({ from: square(move.slice(0, 2)), to: square(move.slice(2, 4)) }));

test("chess: fool's mate ends the game", () => {
  const mate = play("chess", chessMoves("f2f3 e7e5 g2g4 d8h4"));
  assert.deepEqual([mate.result.status, mate.result.winnerSeat], ["win", 1]);
});

test("chess: illegal moves are refused, castling and en passant work", () => {
  const engine = getGameEngine("chess");
  const { state, secret } = engine.createInitialState(0, 2);
  for (const move of chessMoves("e2e5 e1e2 a1a3 e7e5 b1d2")) assert.equal(engine.applyMove(state, secret, 0, move).ok, false);
  const castled = play("chess", chessMoves("e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 e1g1")).board as (string | null)[];
  assert.deepEqual([castled[square("g1")], castled[square("f1")], castled[square("h1")]], ["wK", "wR", null]);
  const passed = play("chess", chessMoves("e2e4 a7a6 e4e5 d7d5 e5d6")).board as (string | null)[];
  assert.equal(passed[square("d5")], null, "the pawn that was passed is taken");
});

test("number duel: the secret numbers never show in the shared state", () => {
  const engine = getGameEngine("number-duel");
  const start = engine.createInitialState(0, 2);
  const picked = engine.applyMove(start.state, start.secret, 0, { type: "pick", number: 73 });
  assert.ok(picked.ok);
  assert.doesNotMatch(JSON.stringify(picked.state), /73/);
  assert.deepEqual(engine.getPrivateView?.(picked.secret, 0), { myNumber: 73 });
  assert.deepEqual(engine.getPrivateView?.(picked.secret, 1), { myNumber: null });
});
