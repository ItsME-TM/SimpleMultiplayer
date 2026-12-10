import { connectFourEngine } from "./connectFour";
import { dotsAndBoxesEngine } from "./dotsAndBoxes";
import { fiveInARowEngine } from "./fiveInARow";
import { hiddenFleetEngine } from "./hiddenFleet";
import { lastStickEngine } from "./lastStick";
import { memoryMatchEngine } from "./memoryMatch";
import { numberDuelEngine } from "./numberDuel";
import { rockPaperScissorsEngine } from "./rockPaperScissors";
import { ticTacToeEngine } from "./ticTacToe";
import { reversiEngine } from "./reversi";
import { checkersEngine } from "./checkers";
import { mancalaEngine } from "./mancala";
import { ultimateTicTacToeEngine } from "./ultimateTicTacToe";
import { hexEngine } from "./hex";
import { nineMensMorrisEngine } from "./nineMensMorris";
import { isolationEngine } from "./isolation";
import { domineeringEngine } from "./domineering";
import { foxAndHoundsEngine } from "./foxAndHounds";
import { chompEngine } from "./chomp";
import { pigEngine } from "./pig";
import { snakesAndLaddersEngine } from "./snakesAndLadders";
import { twentyOneEngine } from "./twentyOne";
import { gemHuntEngine } from "./gemHunt";
import { tugOfWarEngine } from "./tugOfWar";
import { prizeBidEngine } from "./prizeBid";
import { colorFloodEngine } from "./colorFlood";
import { sumToFifteenEngine } from "./sumToFifteen";
import { cornerRaceEngine } from "./cornerRace";
import { wordRaceEngine } from "./wordRace";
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
  {
    type: "reversi",
    name: "Reversi",
    tagline: "Flip your friend's discs. Most discs at the end wins.",
    icon: "⚫⚪",
  },
  {
    type: "checkers",
    name: "Checkers",
    tagline: "Jump, double-jump and crown kings. Capture them all.",
    icon: "🔴⚫",
  },
  {
    type: "mancala",
    name: "Mancala",
    tagline: "Sow seeds round the board and fill your store.",
    icon: "🫘🥣",
  },
  {
    type: "ultimate-tic-tac-toe",
    name: "Ultimate Tic-Tac-Toe",
    tagline: "Nine boards in one. Your move picks where they play next.",
    icon: "#️⃣✨",
  },
  {
    type: "hex",
    name: "Hex",
    tagline: "Link your two sides of the board. Never a draw.",
    icon: "⬡🔗",
  },
  {
    type: "nine-mens-morris",
    name: "Nine Men's Morris",
    tagline: "Make mills of three to knock out enemy pieces.",
    icon: "⚪⚙️",
  },
  {
    type: "isolation",
    name: "Isolation",
    tagline: "Move like a queen. Every square you leave burns.",
    icon: "♛🔥",
  },
  {
    type: "domineering",
    name: "Domineering",
    tagline: "You go vertical, they go horizontal. Last domino wins.",
    icon: "🁢🀱",
  },
  {
    type: "fox-and-hounds",
    name: "Fox & Hounds",
    tagline: "One sly fox against four hounds. Slip through or get trapped.",
    icon: "🦊🐕",
  },
  {
    type: "chomp",
    name: "Chomp",
    tagline: "Bite the chocolate bar. Don't eat the poisoned piece.",
    icon: "🍫☠️",
  },
  {
    type: "pig",
    name: "Pig",
    tagline: "Roll or bank. A 1 wipes your turn. First to 50.",
    icon: "🐷🎲",
  },
  {
    type: "snakes-and-ladders",
    name: "Snakes & Ladders",
    tagline: "Climb ladders, dodge snakes, race to 100.",
    icon: "🐍🪜",
  },
  {
    type: "twenty-one",
    name: "Twenty-One Duel",
    tagline: "Hit or stand. Closest to 21 without busting wins.",
    icon: "🃏2️⃣1️⃣",
  },
  {
    type: "gem-hunt",
    name: "Gem Hunt",
    tagline: "Dig for hidden gems. Numbers hint where they are.",
    icon: "💎⛏️",
  },
  {
    type: "tug-of-war",
    name: "Tug of War",
    tagline: "Secretly spend energy to pull the rope your way.",
    icon: "🪢💪",
  },
  {
    type: "prize-bid",
    name: "Prize Bid",
    tagline: "Bid hidden cards to win the prizes. Most points wins.",
    icon: "🏆🂠",
  },
  {
    type: "color-flood",
    name: "Color Flood",
    tagline: "Change color to soak up the board from your corner.",
    icon: "🎨🌊",
  },
  {
    type: "sum-to-fifteen",
    name: "Sum to Fifteen",
    tagline: "Claim numbers 1-9. Three that add to 15 wins.",
    icon: "🔢➕",
  },
  {
    type: "corner-race",
    name: "Corner Race",
    tagline: "Hop all your pieces into the far corner first.",
    icon: "🏁🔺",
  },
  {
    type: "word-race",
    name: "Word Race",
    tagline: "Guess letters of a hidden word. Right guesses score.",
    icon: "🔤🏃",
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
  "reversi": reversiEngine as unknown as GameEngine<BaseGameState, unknown>,
  "checkers": checkersEngine as unknown as GameEngine<BaseGameState, unknown>,
  "mancala": mancalaEngine as unknown as GameEngine<BaseGameState, unknown>,
  "ultimate-tic-tac-toe": ultimateTicTacToeEngine as unknown as GameEngine<BaseGameState, unknown>,
  "hex": hexEngine as unknown as GameEngine<BaseGameState, unknown>,
  "nine-mens-morris": nineMensMorrisEngine as unknown as GameEngine<BaseGameState, unknown>,
  "isolation": isolationEngine as unknown as GameEngine<BaseGameState, unknown>,
  "domineering": domineeringEngine as unknown as GameEngine<BaseGameState, unknown>,
  "fox-and-hounds": foxAndHoundsEngine as unknown as GameEngine<BaseGameState, unknown>,
  "chomp": chompEngine as unknown as GameEngine<BaseGameState, unknown>,
  "pig": pigEngine as unknown as GameEngine<BaseGameState, unknown>,
  "snakes-and-ladders": snakesAndLaddersEngine as unknown as GameEngine<BaseGameState, unknown>,
  "twenty-one": twentyOneEngine as unknown as GameEngine<BaseGameState, unknown>,
  "gem-hunt": gemHuntEngine as unknown as GameEngine<BaseGameState, unknown>,
  "tug-of-war": tugOfWarEngine as unknown as GameEngine<BaseGameState, unknown>,
  "prize-bid": prizeBidEngine as unknown as GameEngine<BaseGameState, unknown>,
  "color-flood": colorFloodEngine as unknown as GameEngine<BaseGameState, unknown>,
  "sum-to-fifteen": sumToFifteenEngine as unknown as GameEngine<BaseGameState, unknown>,
  "corner-race": cornerRaceEngine as unknown as GameEngine<BaseGameState, unknown>,
  "word-race": wordRaceEngine as unknown as GameEngine<BaseGameState, unknown>,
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
