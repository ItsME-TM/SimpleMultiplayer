import type { GameType } from "./types";

/**
 * Display info only. This file is imported by client components, so it must not import
 * any game engine: engines live in ./engines (server-only) to keep them out of the browser bundle.
 */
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
  {
    type: "bluff-dice",
    name: "Bluff Dice",
    tagline: "Hidden dice, bold bids. Call the bluff or lose a die.",
    icon: "🎲🤥",
    hasPrivateView: true,
  },
];

export function isGameType(value: unknown): value is GameType {
  return GAME_CATALOG.some((game) => game.type === value);
}

export function getGameInfo(gameType: GameType): GameInfo {
  const info = GAME_CATALOG.find((game) => game.type === gameType);
  if (!info) {
    throw new Error(`Unknown game type: ${gameType}`);
  }
  return info;
}
