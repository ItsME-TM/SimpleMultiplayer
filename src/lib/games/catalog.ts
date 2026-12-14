import type { GameType } from "./types";

/**
 * Display info only. This file is imported by client components, so it must not import
 * any game engine: engines live in ./engines (server-only) to keep them out of the browser bundle.
 */
export type GameCategory = "classic" | "strategy" | "cards" | "luck" | "mind";

/** Filter chips on the home page, in display order. */
export const GAME_CATEGORIES: { id: GameCategory; label: string; icon: string }[] = [
  { id: "classic", label: "Classics", icon: "♟️" },
  { id: "strategy", label: "Strategy", icon: "🧠" },
  { id: "cards", label: "Cards", icon: "🃏" },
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
  /** Fewest and most seats. Both default to 2 (a two-player game). */
  minPlayers?: number;
  maxPlayers?: number;
  /** Retired games stay playable in rooms that already have them, but can't be picked any more. */
  retired?: boolean;
}

/** Display info for every game, including retired ones, in the order shown on the home page. */
const ALL_GAMES: GameInfo[] = [
  {
    type: "mafia",
    category: "mind",
    name: "Mafia",
    tagline: "Secret roles. The Mafia strike at night, the town votes by day. More players, more Mafia.",
    icon: "🕴️🌙",
    hasPrivateView: true,
    minPlayers: 4,
    maxPlayers: 8,
  },
  {
    type: "chess",
    category: "classic",
    name: "Chess",
    tagline: "The real thing: castling, en passant, promotion. Checkmate to win.",
    icon: "♚♛",
  },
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
    maxPlayers: 4,
  },
  {
    type: "snakes-and-ladders",
    category: "luck",
    name: "Snakes & Ladders",
    tagline: "Climb ladders, dodge snakes, race to 100.",
    icon: "🐍🪜",
    maxPlayers: 4,
  },
  {
    type: "twenty-one",
    category: "cards",
    name: "Twenty-One Duel",
    tagline: "One card hidden, the rest face up. Hit or stand, closest to 21 wins.",
    icon: "🃏2️⃣1️⃣",
    hasPrivateView: true,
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
    // It plays exactly like Tic-Tac-Toe in disguise, so it no longer shows in the game list.
    retired: true,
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
  {
    type: "land-grab",
    category: "strategy",
    name: "Land Grab",
    tagline: "Grow your land one square at a time. Box others in. Biggest land wins.",
    icon: "🗺️🚩",
    minPlayers: 2,
    maxPlayers: 4,
  },
  {
    type: "party-line",
    category: "classic",
    name: "Party Line",
    tagline: "Three or four players, one board. First to line up four wins.",
    icon: "🟥🟦🟩",
    minPlayers: 3,
    maxPlayers: 4,
  },
  {
    type: "bomb-count",
    category: "strategy",
    name: "Bomb Count",
    tagline: "Add 1, 2 or 3 to the count. Whoever hits 21 is blown out. Last one standing wins.",
    icon: "💣🔢",
    minPlayers: 3,
    maxPlayers: 6,
  },
  {
    type: "unique-pick",
    category: "mind",
    name: "Unique Pick",
    tagline: "Everyone secretly picks 1-10. The lowest number nobody else picked scores.",
    icon: "🤔☝️",
    // Shows "You picked 4" while the others are still picking.
    hasPrivateView: true,
    minPlayers: 3,
    maxPlayers: 6,
  },
  {
    type: "card-chain",
    category: "cards",
    name: "Card Chain",
    tagline: "Build the rows out from the 7s. Can't play? Pass. Empty your hand first.",
    icon: "🃏🔗",
    hasPrivateView: true,
    minPlayers: 3,
    maxPlayers: 6,
  },
  {
    type: "yacht-dice",
    category: "luck",
    name: "Yacht Dice",
    tagline: "Roll five dice up to three times and fill your score sheet. Biggest total wins.",
    icon: "🎲📋",
    minPlayers: 2,
    maxPlayers: 6,
  },
  {
    type: "crazy-eights",
    category: "cards",
    name: "Crazy Eights",
    tagline: "Match the suit or the number. Eights are wild. Empty your hand first.",
    icon: "🃏8️⃣",
    hasPrivateView: true,
    minPlayers: 2,
    maxPlayers: 6,
  },
  {
    type: "hearts",
    category: "cards",
    name: "Hearts",
    tagline: "Win tricks without taking hearts or the queen of spades. Lowest score wins.",
    icon: "♥️♠️",
    hasPrivateView: true,
    minPlayers: 3,
    maxPlayers: 6,
  },
];

ALL_GAMES.push(
  {
    type: "i-doubt-it",
    category: "cards",
    name: "I Doubt It",
    tagline: "Play cards face down and claim the rank that's due. Bluff, or call out the liars.",
    icon: "🃏🤥",
    hasPrivateView: true,
    minPlayers: 3,
    maxPlayers: 6,
  },
  {
    type: "go-fish",
    category: "cards",
    name: "Go Fish",
    tagline: "Ask friends for cards you need. Collect four of a kind. Most books wins.",
    icon: "🎣🐟",
    hasPrivateView: true,
    minPlayers: 2,
    maxPlayers: 6,
  },
);

/** Games that can be picked for a new room or game, in display order. */
export const GAME_CATALOG: GameInfo[] = ALL_GAMES.filter((game) => !game.retired);

export function minPlayersOf(game: GameInfo): number {
  return game.minPlayers ?? 2;
}

export function maxPlayersOf(game: GameInfo): number {
  return game.maxPlayers ?? 2;
}

export function supportsPlayerCount(game: GameInfo, count: number): boolean {
  return count >= minPlayersOf(game) && count <= maxPlayersOf(game);
}

/** "2 players", "3-6 players" */
export function playerCountLabel(game: GameInfo): string {
  const min = minPlayersOf(game);
  const max = maxPlayersOf(game);
  return min === max ? `${min} players` : `${min}-${max} players`;
}

/** True for a game that can be picked now (not retired). */
export function isGameType(value: unknown): value is GameType {
  return GAME_CATALOG.some((game) => game.type === value);
}

export function getGameInfo(gameType: GameType): GameInfo {
  const info = ALL_GAMES.find((game) => game.type === gameType);
  if (!info) {
    throw new Error(`Unknown game type: ${gameType}`);
  }
  return info;
}
