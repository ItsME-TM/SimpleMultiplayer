export type GameType =
  | "tic-tac-toe"
  | "connect-four"
  | "rock-paper-scissors"
  | "dots-and-boxes"
  | "five-in-a-row"
  | "last-stick"
  | "number-duel"
  | "memory-match"
  | "hidden-fleet"
  | "reversi"
  | "checkers"
  | "mancala"
  | "ultimate-tic-tac-toe"
  | "hex"
  | "nine-mens-morris"
  | "isolation"
  | "domineering"
  | "fox-and-hounds"
  | "chomp"
  | "pig"
  | "snakes-and-ladders"
  | "twenty-one"
  | "gem-hunt"
  | "tug-of-war"
  | "prize-bid"
  | "color-flood"
  | "sum-to-fifteen"
  | "corner-race"
  | "word-race"
  | "bluff-dice";

/** A seat is a player's position in the room: 0 = host, 1 = guest. */
export type Seat = 0 | 1;

export type ResultStatus = "ongoing" | "win" | "draw";

export interface GameResult {
  status: ResultStatus;
  winnerSeat: Seat | null;
}

/** Fields every game state shares, so the room service can treat games the same way. */
export interface BaseGameState {
  result: GameResult;
  startingSeat: Seat;
}

export type MoveOutcome<TState, TSecret> =
  | { ok: true; state: TState; secret: TSecret }
  | { ok: false; error: string };

export interface GameSetup<TState, TSecret> {
  state: TState;
  secret: TSecret;
}

/**
 * A game engine is pure logic: no network, no database.
 * `move` is `unknown` because it comes from the network and each engine validates it.
 */
export interface GameEngine<TState extends BaseGameState, TSecret> {
  createInitialState(startingSeat: Seat): GameSetup<TState, TSecret>;
  applyMove(state: TState, secret: TSecret, seat: Seat, move: unknown): MoveOutcome<TState, TSecret>;
  /**
   * Optional: the part of the secret one player is allowed to see (e.g. their own ships).
   * Served only to that player, after their token is checked.
   */
  getPrivateView?(secret: TSecret, seat: Seat): unknown;
}
