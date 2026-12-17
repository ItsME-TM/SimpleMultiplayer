import type { BaseGameState, GameEngine, GameType } from "@/lib/games/types";

/**
 * Games that can be played offline on one shared phone (pass and play).
 *
 * Only turn-based games where nothing on the board is secret from the other players are listed:
 * the person holding the phone plays the current turn, then hands it on. Games with private hands
 * or secret picks need each player on their own phone, so they stay online only.
 *
 * Engines and boards load as their own chunks, the same chunks the online rooms use. The offline
 * page downloads all of them while online so the service worker can keep them for later.
 */
type AnyEngine = GameEngine<BaseGameState, unknown>;
type Loader = () => Promise<unknown>;

export interface OfflineGame {
  type: GameType;
  loadEngine: () => Promise<AnyEngine>;
  loadBoard: Loader;
  /** Moves whose result is a surprise (dice, a card turning over) show briefly as happening first. */
  revealsSlowly?: boolean;
  /** The board can turn to face each player; offline it stays still unless they choose otherwise. */
  canTurnBoard?: boolean;
}

function engine<T>(load: () => Promise<T>): () => Promise<AnyEngine> {
  return load as unknown as () => Promise<AnyEngine>;
}

/** In the order shown: games for a group first, then two-player favourites. */
export const OFFLINE_GAMES: OfflineGame[] = [
  {
    type: "yacht-dice",
    loadEngine: engine(() => import("@/lib/games/yachtDice").then((m) => m.yachtDiceEngine)),
    loadBoard: () => import("@/components/games/YachtDiceBoard"),
    revealsSlowly: true,
  },
  {
    type: "bomb-count",
    loadEngine: engine(() => import("@/lib/games/bombCount").then((m) => m.bombCountEngine)),
    loadBoard: () => import("@/components/games/BombCountBoard"),
  },
  {
    type: "pig",
    loadEngine: engine(() => import("@/lib/games/pig").then((m) => m.pigEngine)),
    loadBoard: () => import("@/components/games/PigBoard"),
    revealsSlowly: true,
  },
  {
    type: "snakes-and-ladders",
    loadEngine: engine(() => import("@/lib/games/snakesAndLadders").then((m) => m.snakesAndLaddersEngine)),
    loadBoard: () => import("@/components/games/SnakesAndLaddersBoard"),
    revealsSlowly: true,
  },
  {
    type: "land-grab",
    loadEngine: engine(() => import("@/lib/games/landGrab").then((m) => m.landGrabEngine)),
    loadBoard: () => import("@/components/games/LandGrabBoard"),
  },
  {
    type: "party-line",
    loadEngine: engine(() => import("@/lib/games/partyLine").then((m) => m.partyLineEngine)),
    loadBoard: () => import("@/components/games/PartyLineBoard"),
  },
  {
    type: "chess",
    loadEngine: engine(() => import("@/lib/games/chess").then((m) => m.chessEngine)),
    loadBoard: () => import("@/components/games/ChessBoard"),
    canTurnBoard: true,
  },
  {
    type: "checkers",
    loadEngine: engine(() => import("@/lib/games/checkers").then((m) => m.checkersEngine)),
    loadBoard: () => import("@/components/games/CheckersBoard"),
    canTurnBoard: true,
  },
  {
    type: "connect-four",
    loadEngine: engine(() => import("@/lib/games/connectFour").then((m) => m.connectFourEngine)),
    loadBoard: () => import("@/components/games/ConnectFourBoard"),
  },
  {
    type: "tic-tac-toe",
    loadEngine: engine(() => import("@/lib/games/ticTacToe").then((m) => m.ticTacToeEngine)),
    loadBoard: () => import("@/components/games/TicTacToeBoard"),
  },
  {
    type: "dots-and-boxes",
    loadEngine: engine(() => import("@/lib/games/dotsAndBoxes").then((m) => m.dotsAndBoxesEngine)),
    loadBoard: () => import("@/components/games/DotsAndBoxesBoard"),
  },
  {
    type: "memory-match",
    loadEngine: engine(() => import("@/lib/games/memoryMatch").then((m) => m.memoryMatchEngine)),
    loadBoard: () => import("@/components/games/MemoryMatchBoard"),
    revealsSlowly: true,
  },
  {
    type: "reversi",
    loadEngine: engine(() => import("@/lib/games/reversi").then((m) => m.reversiEngine)),
    loadBoard: () => import("@/components/games/ReversiBoard"),
  },
  {
    type: "mancala",
    loadEngine: engine(() => import("@/lib/games/mancala").then((m) => m.mancalaEngine)),
    loadBoard: () => import("@/components/games/MancalaBoard"),
    canTurnBoard: true,
  },
  {
    type: "five-in-a-row",
    loadEngine: engine(() => import("@/lib/games/fiveInARow").then((m) => m.fiveInARowEngine)),
    loadBoard: () => import("@/components/games/FiveInARowBoard"),
  },
  {
    type: "ultimate-tic-tac-toe",
    loadEngine: engine(() => import("@/lib/games/ultimateTicTacToe").then((m) => m.ultimateTicTacToeEngine)),
    loadBoard: () => import("@/components/games/UltimateTicTacToeBoard"),
  },
  {
    type: "gem-hunt",
    loadEngine: engine(() => import("@/lib/games/gemHunt").then((m) => m.gemHuntEngine)),
    loadBoard: () => import("@/components/games/GemHuntBoard"),
    revealsSlowly: true,
  },
  {
    type: "word-race",
    loadEngine: engine(() => import("@/lib/games/wordRace").then((m) => m.wordRaceEngine)),
    loadBoard: () => import("@/components/games/WordRaceBoard"),
  },
  {
    type: "nine-mens-morris",
    loadEngine: engine(() => import("@/lib/games/nineMensMorris").then((m) => m.nineMensMorrisEngine)),
    loadBoard: () => import("@/components/games/NineMensMorrisBoard"),
  },
  {
    type: "hex",
    loadEngine: engine(() => import("@/lib/games/hex").then((m) => m.hexEngine)),
    loadBoard: () => import("@/components/games/HexBoard"),
  },
  {
    type: "isolation",
    loadEngine: engine(() => import("@/lib/games/isolation").then((m) => m.isolationEngine)),
    loadBoard: () => import("@/components/games/IsolationBoard"),
  },
  {
    type: "fox-and-hounds",
    loadEngine: engine(() => import("@/lib/games/foxAndHounds").then((m) => m.foxAndHoundsEngine)),
    loadBoard: () => import("@/components/games/FoxAndHoundsBoard"),
  },
  {
    type: "corner-race",
    loadEngine: engine(() => import("@/lib/games/cornerRace").then((m) => m.cornerRaceEngine)),
    loadBoard: () => import("@/components/games/CornerRaceBoard"),
    canTurnBoard: true,
  },
  {
    type: "domineering",
    loadEngine: engine(() => import("@/lib/games/domineering").then((m) => m.domineeringEngine)),
    loadBoard: () => import("@/components/games/DomineeringBoard"),
  },
  {
    type: "color-flood",
    loadEngine: engine(() => import("@/lib/games/colorFlood").then((m) => m.colorFloodEngine)),
    loadBoard: () => import("@/components/games/ColorFloodBoard"),
  },
  {
    type: "chomp",
    loadEngine: engine(() => import("@/lib/games/chomp").then((m) => m.chompEngine)),
    loadBoard: () => import("@/components/games/ChompBoard"),
  },
  {
    type: "last-stick",
    loadEngine: engine(() => import("@/lib/games/lastStick").then((m) => m.lastStickEngine)),
    loadBoard: () => import("@/components/games/LastStickBoard"),
  },
];

const BY_TYPE = new Map(OFFLINE_GAMES.map((game) => [game.type, game]));

export function getOfflineGame(type: GameType | string | null | undefined): OfflineGame | null {
  return (type && BY_TYPE.get(type as GameType)) || null;
}

let warmed: Promise<void> | null = null;

/**
 * Downloads every offline game's code (once per page) so the service worker keeps a copy and
 * the games still open with no internet. Failures are ignored: it is only a head start.
 */
export function warmOfflineGames(): Promise<void> {
  if (!warmed) {
    warmed = Promise.allSettled(OFFLINE_GAMES.flatMap((game) => [game.loadEngine(), game.loadBoard()])).then(() => undefined);
  }
  return warmed;
}
