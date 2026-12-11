import type { GameType } from "./types";

/**
 * Display info only. This file is imported by client components, so it must not import
 * any game engine: engines live in ./engines (server-only) to keep them out of the browser bundle.
 */
export type GameCategory = "classic" | "strategy" | "luck" | "mind";

/** Filter chips on the home page, in display order. */
export const GAME_CATEGORIES: { id: GameCategory; label: string; icon: string }[] = [
  { id: "classic", label: "Classics", icon: "♟️" },
  { id: "strategy", label: "Strategy", icon: "🧠" },
  { id: "luck", label: "Luck & dice", icon: "🎲" },
  { id: "mind", label: "Mind games", icon: "🤫" },
];

export interface GameInfo {
  type: GameType;
  category: GameCategory;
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
    category: "classic",
    name: "Tic-Tac-Toe",
    tagline: "Get three in a row before your friend does.",
    icon: "❌⭕",
  },
  {
    type: "connect-four",
    category: "classic",
    name: "Connect Four",
    tagline: "Drop discs and connect four in any direction.",
    icon: "🔴🟡",
  },
  {
    type: "rock-paper-scissors",
    category: "mind",
    name: "Rock Paper Scissors",
    tagline: "Secret picks, best of five. First to three wins.",
    icon: "✊✋✌️",
  },
  {
    type: "dots-and-boxes",
    category: "classic",
    name: "Dots & Boxes",
    tagline: "Draw lines, close boxes, and steal the most squares.",
    icon: "⬜✏️",
  },
  {
    type: "five-in-a-row",
    category: "classic",
    name: "Five in a Row",
    tagline: "A big board. Line up five stones before your friend.",
    icon: "⚫⚪",
  },
  {
    type: "last-stick",
    category: "strategy",
    name: "Last Stick",
    tagline: "Take sticks from one row. Whoever takes the last one loses.",
    icon: "🥢",
  },
  {
    type: "number-duel",
    category: "mind",
    name: "Number Duel",
    tagline: "Hide a number from 1 to 100. Crack your friend's first.",
    icon: "🔢🕵️",
    hasPrivateView: true,
  },
  {
    type: "memory-match",
    category: "classic",
    name: "Memory Match",
    tagline: "Flip two cards a turn. Most pairs wins.",
    icon: "🃏🧠",
  },
  {
    type: "hidden-fleet",
    category: "mind",
    name: "Hidden Fleet",
    tagline: "Hide your ships, then fire blind. Hit and you shoot again. Sink the whole fleet to win.",
    icon: "🚢💥",
    hasPrivateView: true,
  },
  {
    type: "reversi",
    category: "classic",
    name: "Reversi",
    tagline: "Flip your friend's discs. Most discs at the end wins.",
    icon: "⚫⚪",
  },
  {
    type: "checkers",
    category: "classic",
    name: "Checkers",
    tagline: "Jump, double-jump and crown kings. Capture them all.",
    icon: "🔴⚫",
  },
  {
    type: "mancala",
    category: "classic",
    name: "Mancala",
    tagline: "Sow seeds round the board and fill your store.",
    icon: "🫘🥣",
  },
  {
    type: "ultimate-tic-tac-toe",
    category: "strategy",
    name: "Ultimate Tic-Tac-Toe",
    tagline: "Nine boards in one. Your move picks where they play next.",
    icon: "#️⃣✨",
  },
  {
    type: "hex",
    category: "strategy",
    name: "Hex",
    tagline: "Link your two sides of the board. Never a draw.",
    icon: "⬡🔗",
  },
  {
    type: "nine-mens-morris",
    category: "classic",
    name: "Nine Men's Morris",
    tagline: "Make mills of three to knock out enemy pieces.",
    icon: "⚪⚙️",
  },
  {
    type: "isolation",
    category: "strategy",
    name: "Isolation",
    tagline: "Move like a queen. Every square you leave burns.",
    icon: "♛🔥",
  },
  {
    type: "domineering",
    category: "strategy",
    name: "Domineering",
    tagline: "You go vertical, they go horizontal. Last domino wins.",
    icon: "🁢🀱",
  },
  {
    type: "fox-and-hounds",
    category: "strategy",
    name: "Fox & Hounds",
    tagline: "One sly fox against four hounds. Slip through or get trapped.",
    icon: "🦊🐕",
  },
  {
    type: "chomp",
    category: "strategy",
    name: "Chomp",
    tagline: "Bite the chocolate bar. Don't eat the poisoned piece.",
    icon: "🍫☠️",
  },
  {
    type: "pig",
    category: "luck",
    name: "Pig",
    tagline: "Roll or bank. A 1 wipes your turn. First to 50.",
    icon: "🐷🎲",
  },
  {
    type: "snakes-and-ladders",
    category: "luck",
    name: "Snakes & Ladders",
    tagline: "Climb ladders, dodge snakes, race to 100.",
    icon: "🐍🪜",
  },
  {
    type: "twenty-one",
    category: "luck",
    name: "Twenty-One Duel",
    tagline: "Hit or stand. Closest to 21 without busting wins.",
    icon: "🃏2️⃣1️⃣",
  },
  {
    type: "gem-hunt",
    category: "luck",
    name: "Gem Hunt",
    tagline: "Dig for hidden gems. Numbers hint where they are.",
    icon: "💎⛏️",
  },
  {
    type: "tug-of-war",
    category: "mind",
    name: "Tug of War",
    tagline: "Secretly spend energy to pull the rope your way.",
    icon: "🪢💪",
  },
  {
    type: "prize-bid",
    category: "mind",
    name: "Prize Bid",
    tagline: "Bid hidden cards to win the prizes. Most points wins.",
    icon: "🏆🂠",
  },
  {
    type: "color-flood",
    category: "strategy",
    name: "Color Flood",
    tagline: "Change color to soak up the board from your corner.",
    icon: "🎨🌊",
  },
  {
    type: "sum-to-fifteen",
    category: "strategy",
    name: "Sum to Fifteen",
    tagline: "Claim numbers 1-9. Three that add to 15 wins.",
    icon: "🔢➕",
  },
  {
    type: "corner-race",
    category: "strategy",
    name: "Corner Race",
    tagline: "Hop all your pieces into the far corner first.",
    icon: "🏁🔺",
  },
  {
    type: "word-race",
    category: "mind",
    name: "Word Race",
    tagline: "Guess letters of a hidden word. Right guesses score.",
    icon: "🔤🏃",
  },
  {
    type: "bluff-dice",
    category: "mind",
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
