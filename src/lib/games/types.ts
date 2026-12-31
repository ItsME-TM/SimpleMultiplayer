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
  | "bluff-dice"
  | "land-grab"
  | "unique-pick"
  | "bomb-count"
  | "party-line"
  | "card-chain"
  | "chess"
  | "yacht-dice"
  | "crazy-eights"
  | "hearts"
  | "mafia"
  | "i-doubt-it"
  | "go-fish";

/**
 * A seat is a player's position in the current game: 0 = first player, 1 = second, and so on.
 * Two-player games only ever use 0 and 1; party games use up to their own `maxPlayers`.
 */
export type Seat = number;

export type ResultStatus = "ongoing" | "win" | "draw";

/** How a player lost without the game reaching its own end. */
export type ForfeitKind = "resigned" | "timed-out" | "left";

export interface GameResult {
  status: ResultStatus;
  /** The winner, or the first winner of a winning team. */
  winnerSeat: Seat | null;
  /** Every winner, for team games (e.g. the whole town in Mafia). Absent for a single winner. */
  winnerSeats?: Seat[];
  /** Name of the winning team, e.g. "The town". */
  winnerLabel?: string;
  /** Set when the game ended because a player gave up, stopped moving or left. */
  forfeit?: { seat: Seat; kind: ForfeitKind };
}

/** Running score of the games played in a row by the same seats (kept across rematches). */
export interface SeriesTally {
  /** Wins per seat. */
  wins: number[];
  draws: number;
}

/** Fields every game state shares, so the room service can treat games the same way. */
export interface BaseGameState {
  result: GameResult;
  startingSeat: Seat;
  /** Earlier games between these seats in this room. Set by the room service, never by engines. */
  series?: SeriesTally;
  /** When the game last changed (a move or the start), in ms since 1970. Set by the room service. */
  movedAt?: number;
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
  /** `playerCount` is how many seats the game starts with (2 for two-player games). */
  createInitialState(startingSeat: Seat, playerCount: number): GameSetup<TState, TSecret>;
  applyMove(state: TState, secret: TSecret, seat: Seat, move: unknown): MoveOutcome<TState, TSecret>;
  /**
   * Optional: the part of the secret one player is allowed to see (e.g. their own ships).
   * Served only to that player, after their token is checked.
   */
  getPrivateView?(secret: TSecret, seat: Seat): unknown;
}
