import { connectFourEngine } from "./connectFour";
import { rockPaperScissorsEngine } from "./rockPaperScissors";
import { ticTacToeEngine } from "./ticTacToe";
import type { BaseGameState, GameEngine, GameType } from "./types";

export interface GameInfo {
  type: GameType;
  name: string;
  tagline: string;
  icon: string;
}

/** Display info for every game, in the order shown on the home page. */
export const GAME_CATALOG: GameInfo[] = [
  {
    type: "tic-tac-toe",
    name: "Tic-Tac-Toe",
    tagline: "Get three in a row before your friend does.",
    icon: "❌⭕",
  },
  {
    type: "connect-four",
    name: "Connect Four",
    tagline: "Drop discs and connect four in any direction.",
    icon: "🔴🟡",
  },
  {
    type: "rock-paper-scissors",
    name: "Rock Paper Scissors",
    tagline: "Secret picks, best of five. First to three wins.",
    icon: "✊✋✌️",
  },
];

// The registry is loosely typed on purpose: the room service only needs the shared BaseGameState fields.
const GAME_ENGINES: Record<GameType, GameEngine<BaseGameState, unknown>> = {
  "tic-tac-toe": ticTacToeEngine as unknown as GameEngine<BaseGameState, unknown>,
  "connect-four": connectFourEngine as unknown as GameEngine<BaseGameState, unknown>,
  "rock-paper-scissors": rockPaperScissorsEngine as unknown as GameEngine<BaseGameState, unknown>,
};

export function isGameType(value: unknown): value is GameType {
  return GAME_CATALOG.some((game) => game.type === value);
}

export function getGameEngine(gameType: GameType): GameEngine<BaseGameState, unknown> {
  return GAME_ENGINES[gameType];
}

export function getGameInfo(gameType: GameType): GameInfo {
  const info = GAME_CATALOG.find((game) => game.type === gameType);
  if (!info) {
    throw new Error(`Unknown game type: ${gameType}`);
  }
  return info;
}
