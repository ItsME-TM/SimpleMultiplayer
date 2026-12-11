import type { BaseGameState, GameEngine, GameType, MoveOutcome, Seat } from "./types";

/**
 * Client-side move prediction, so a player sees their own move at once instead of after the
 * server round trip. Only games whose moves are fully decided by the public state are listed:
 * no hidden secret and no dice or shuffles inside `applyMove`. The server still runs the same
 * engine and its answer always wins.
 *
 * Each engine is its own chunk, so a room only downloads the logic for the game being played.
 */
type AnyEngine = GameEngine<BaseGameState, unknown>;
type EngineLoader = () => Promise<AnyEngine>;

function engine<T>(load: () => Promise<T>): EngineLoader {
  return load as unknown as EngineLoader;
}

const PREDICTABLE_ENGINES: Partial<Record<GameType, EngineLoader>> = {
  "tic-tac-toe": engine(() => import("./ticTacToe").then((m) => m.ticTacToeEngine)),
  "connect-four": engine(() => import("./connectFour").then((m) => m.connectFourEngine)),
  "dots-and-boxes": engine(() => import("./dotsAndBoxes").then((m) => m.dotsAndBoxesEngine)),
  "five-in-a-row": engine(() => import("./fiveInARow").then((m) => m.fiveInARowEngine)),
  "last-stick": engine(() => import("./lastStick").then((m) => m.lastStickEngine)),
  "reversi": engine(() => import("./reversi").then((m) => m.reversiEngine)),
  "checkers": engine(() => import("./checkers").then((m) => m.checkersEngine)),
  "mancala": engine(() => import("./mancala").then((m) => m.mancalaEngine)),
  "ultimate-tic-tac-toe": engine(() => import("./ultimateTicTacToe").then((m) => m.ultimateTicTacToeEngine)),
  "hex": engine(() => import("./hex").then((m) => m.hexEngine)),
  "nine-mens-morris": engine(() => import("./nineMensMorris").then((m) => m.nineMensMorrisEngine)),
  "isolation": engine(() => import("./isolation").then((m) => m.isolationEngine)),
  "domineering": engine(() => import("./domineering").then((m) => m.domineeringEngine)),
  "fox-and-hounds": engine(() => import("./foxAndHounds").then((m) => m.foxAndHoundsEngine)),
  "chomp": engine(() => import("./chomp").then((m) => m.chompEngine)),
  "color-flood": engine(() => import("./colorFlood").then((m) => m.colorFloodEngine)),
  "sum-to-fifteen": engine(() => import("./sumToFifteen").then((m) => m.sumToFifteenEngine)),
  "corner-race": engine(() => import("./cornerRace").then((m) => m.cornerRaceEngine)),
  "land-grab": engine(() => import("./landGrab").then((m) => m.landGrabEngine)),
  "party-line": engine(() => import("./partyLine").then((m) => m.partyLineEngine)),
  "bomb-count": engine(() => import("./bombCount").then((m) => m.bombCountEngine)),
  "chess": engine(() => import("./chess").then((m) => m.chessEngine)),
};

export type MovePredictor = (state: BaseGameState, seat: Seat, move: unknown) => MoveOutcome<BaseGameState, unknown>;

export function canPredictMoves(gameType: GameType): boolean {
  return gameType in PREDICTABLE_ENGINES;
}

/** Loads the predictor for a game, or resolves to null when its moves can't be predicted. */
export async function loadMovePredictor(gameType: GameType): Promise<MovePredictor | null> {
  const load = PREDICTABLE_ENGINES[gameType];
  if (!load) {
    return null;
  }
  const gameEngine = await load();
  return (state, seat, move) => {
    const outcome = gameEngine.applyMove(state, {}, seat, move);
    // Keep the match score, as the server does.
    return outcome.ok && state.series ? { ...outcome, state: { ...outcome.state, series: state.series } } : outcome;
  };
}
