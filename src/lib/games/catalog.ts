import { connectFourEngine } from "./connectFour";
import { dotsAndBoxesEngine } from "./dotsAndBoxes";
import { fiveInARowEngine } from "./fiveInARow";
import { hiddenFleetEngine } from "./hiddenFleet";
import { lastStickEngine } from "./lastStick";
import { memoryMatchEngine } from "./memoryMatch";
import { numberDuelEngine } from "./numberDuel";
import { rockPaperScissorsEngine } from "./rockPaperScissors";
import { ticTacToeEngine } from "./ticTacToe";
import type { BaseGameState, GameEngine, GameType } from "./types";

export interface GameInfo {
  type: GameType;
  name: string;
  tagline: string;
  icon: string;
  /** True when each player has their own secret view (e.g. their hidden ships) to load. */
  hasPrivateView?: boolean;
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
  {
    type: "dots-and-boxes",
    name: "Dots & Boxes",
    tagline: "Draw lines, close boxes, and steal the most squares.",
    icon: "⬜✏️",
  },
  {
    type: "five-in-a-row",
    name: "Five in a Row",
    tagline: "A big board. Line up five stones before your friend.",
    icon: "⚫⚪",
  },
  {
    type: "last-stick",
    name: "Last Stick",
    tagline: "Take sticks from one row. Whoever takes the last one loses.",
    icon: "🥢",
  },
  {
    type: "number-duel",
    name: "Number Duel",
    tagline: "Hide a number from 1 to 100. Crack your friend's first.",
    icon: "🔢🕵️",
    hasPrivateView: true,
  },
  {
    type: "memory-match",
    name: "Memory Match",
    tagline: "Flip two cards a turn. Most pairs wins.",
    icon: "🃏🧠",
  },
  {
    type: "hidden-fleet",
    name: "Hidden Fleet",
    tagline: "Hide your ships, then fire blind. Sink the whole fleet to win.",
    icon: "🚢💥",
    hasPrivateView: true,
  },
];

// The registry is loosely typed on purpose: the room service only needs the shared BaseGameState fields.
const GAME_ENGINES: Record<GameType, GameEngine<BaseGameState, unknown>> = {
  "tic-tac-toe": ticTacToeEngine as unknown as GameEngine<BaseGameState, unknown>,
  "connect-four": connectFourEngine as unknown as GameEngine<BaseGameState, unknown>,
  "rock-paper-scissors": rockPaperScissorsEngine as unknown as GameEngine<BaseGameState, unknown>,
  "dots-and-boxes": dotsAndBoxesEngine as unknown as GameEngine<BaseGameState, unknown>,
  "five-in-a-row": fiveInARowEngine as unknown as GameEngine<BaseGameState, unknown>,
  "last-stick": lastStickEngine as unknown as GameEngine<BaseGameState, unknown>,
  "number-duel": numberDuelEngine as unknown as GameEngine<BaseGameState, unknown>,
  "memory-match": memoryMatchEngine as unknown as GameEngine<BaseGameState, unknown>,
  "hidden-fleet": hiddenFleetEngine as unknown as GameEngine<BaseGameState, unknown>,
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
