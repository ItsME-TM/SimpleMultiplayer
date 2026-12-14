/**
 * Everything players can own: avatars (characters shown on their player card), emotes
 * (animated reactions they can send mid-game) and show-off cosmetics that everyone in the
 * room sees: animated avatar frames, name effects and badges. Client-safe: the server reads
 * the same prices, so a buyer can never choose their own price.
 */

export type ItemKind = "avatar" | "emote" | "frame" | "nameFx" | "badge";

/** The cosmetics a player wears next to their avatar. One of each at most. */
export type CosmeticSlot = "frame" | "nameFx" | "badge";
export const COSMETIC_SLOTS: CosmeticSlot[] = ["frame", "nameFx", "badge"];

/** How an emote's icon moves inside its bubble (see .emote-fx-* in globals.css). */
export type EmoteFx = "wiggle" | "bounce" | "wave" | "spin" | "shake" | "pulse" | "float" | "zoom" | "launch";

export interface StoreItem {
  id: string;
  kind: ItemKind;
  name: string;
  /** Emoji shown for the item. */
  icon: string;
  /**
   * Avatars: background colour of the badge. Emotes: the bubble text.
   * Frames, name effects and badges: a short description for the store.
   */
  detail: string;
  /** 0 = free for everyone, guests included. */
  price: number;
  /** Emotes: how the icon moves. */
  fx?: EmoteFx;
  /** Emotes: little emoji that burst out of the bubble. Frames: emoji that circles the avatar. */
  particles?: string[];
  /** Frames: emoji that sits on top of the avatar. */
  topper?: string;
}

export const AVATARS: StoreItem[] = [
  { id: "smiley", kind: "avatar", name: "Smiley", icon: "🙂", detail: "#8b5cf6", price: 0 },
  { id: "cat", kind: "avatar", name: "Sneaky Cat", icon: "🐱", detail: "#f59e0b", price: 40 },
  { id: "frog", kind: "avatar", name: "Chill Frog", icon: "🐸", detail: "#22c55e", price: 40 },
  { id: "panda", kind: "avatar", name: "Panda Pro", icon: "🐼", detail: "#64748b", price: 60 },
  { id: "fox", kind: "avatar", name: "Clever Fox", icon: "🦊", detail: "#f97316", price: 60 },
  { id: "robot", kind: "avatar", name: "Robo Brain", icon: "🤖", detail: "#0ea5e9", price: 80 },
  { id: "alien", kind: "avatar", name: "Space Visitor", icon: "👽", detail: "#10b981", price: 100 },
  { id: "ghost", kind: "avatar", name: "Board Ghost", icon: "👻", detail: "#a78bfa", price: 100 },
  { id: "ninja", kind: "avatar", name: "Shadow Ninja", icon: "🥷", detail: "#1e293b", price: 150 },
  { id: "wizard", kind: "avatar", name: "Game Wizard", icon: "🧙", detail: "#6366f1", price: 200 },
  { id: "dragon", kind: "avatar", name: "Dragon", icon: "🐉", detail: "#dc2626", price: 300 },
  { id: "crown", kind: "avatar", name: "Royal Champ", icon: "👑", detail: "#eab308", price: 500 },
];

export const EMOTES: StoreItem[] = [
  { id: "thumbs", kind: "emote", name: "Nice", icon: "👍", detail: "Nice one!", price: 0, fx: "bounce" },
  { id: "gg", kind: "emote", name: "GG", icon: "🤝", detail: "Good game!", price: 0, fx: "pulse" },
  { id: "hi", kind: "emote", name: "Hello", icon: "👋", detail: "Hi there!", price: 0, fx: "wave" },
  { id: "laugh", kind: "emote", name: "LOL", icon: "😂", detail: "HAHAHA", price: 30, fx: "shake", particles: ["😂", "💦"] },
  { id: "mock", kind: "emote", name: "Too Easy", icon: "😜", detail: "Too easy!", price: 40, fx: "wiggle" },
  { id: "sad", kind: "emote", name: "Sad", icon: "😢", detail: "Noooo…", price: 30, fx: "float", particles: ["💧"] },
  { id: "rage", kind: "emote", name: "Rage", icon: "😤", detail: "Grrrr!", price: 40, fx: "shake", particles: ["💢", "💨"] },
  { id: "think", kind: "emote", name: "Hmm", icon: "🤔", detail: "Hmmm…", price: 30, fx: "wiggle", particles: ["❓"] },
  { id: "shock", kind: "emote", name: "Shock", icon: "😱", detail: "No way!", price: 40, fx: "zoom", particles: ["❗"] },
  { id: "cool", kind: "emote", name: "Cool", icon: "😎", detail: "Stay cool", price: 50, fx: "bounce", particles: ["✨"] },
  { id: "sleep", kind: "emote", name: "Sleepy", icon: "😴", detail: "Your turn… zzz", price: 50, fx: "float", particles: ["💤"] },
  { id: "clown", kind: "emote", name: "Clown", icon: "🤡", detail: "Nice move, clown", price: 60, fx: "spin", particles: ["🎈"] },
  { id: "skull", kind: "emote", name: "I'm Dead", icon: "💀", detail: "I'm dead 💀", price: 60, fx: "zoom", particles: ["💀"] },
  { id: "flex", kind: "emote", name: "Flex", icon: "💪", detail: "Built different", price: 80, fx: "pulse", particles: ["💪", "✨"] },
  { id: "trophy", kind: "emote", name: "Winner", icon: "🏆", detail: "Champion!", price: 100, fx: "bounce", particles: ["✨", "⭐"] },
  { id: "loser", kind: "emote", name: "L", icon: "🫵", detail: "Take the L", price: 100, fx: "zoom", particles: ["🫵"] },
  { id: "crybaby", kind: "emote", name: "Cry Baby", icon: "🍼", detail: "Need a tissue?", price: 120, fx: "shake", particles: ["😭", "💧"] },
  { id: "fire", kind: "emote", name: "On Fire", icon: "🔥", detail: "I'm on fire!", price: 150, fx: "pulse", particles: ["🔥"] },
  // Animated party pack: every one of these bursts out of the bubble.
  { id: "love", kind: "emote", name: "Love It", icon: "😍", detail: "Love that!", price: 80, fx: "pulse", particles: ["💖", "💕"] },
  { id: "ghostboo", kind: "emote", name: "Boo!", icon: "👻", detail: "Boo!", price: 100, fx: "float", particles: ["👻"] },
  { id: "popcorn", kind: "emote", name: "Popcorn", icon: "🍿", detail: "This is good…", price: 100, fx: "bounce", particles: ["🍿"] },
  { id: "party", kind: "emote", name: "Party", icon: "🎉", detail: "Let's gooo!", price: 120, fx: "bounce", particles: ["🎊", "🎉", "✨"] },
  { id: "icecold", kind: "emote", name: "Ice Cold", icon: "🥶", detail: "Ice cold", price: 120, fx: "shake", particles: ["❄️"] },
  { id: "rocket", kind: "emote", name: "To The Moon", icon: "🚀", detail: "To the moon!", price: 150, fx: "launch", particles: ["✨", "⭐"] },
  { id: "boom", kind: "emote", name: "Boom", icon: "💥", detail: "BOOM!", price: 150, fx: "zoom", particles: ["💥", "🔥"] },
  { id: "zap", kind: "emote", name: "Zap", icon: "⚡", detail: "Lightning fast", price: 150, fx: "shake", particles: ["⚡"] },
  { id: "rainbow", kind: "emote", name: "Good Vibes", icon: "🌈", detail: "Good vibes only", price: 180, fx: "float", particles: ["🌈", "✨"] },
  { id: "money", kind: "emote", name: "Too Rich", icon: "🤑", detail: "Too rich for this", price: 200, fx: "bounce", particles: ["💸", "💰"] },
  { id: "goat", kind: "emote", name: "The GOAT", icon: "🐐", detail: "The GOAT", price: 200, fx: "wiggle", particles: ["🐐", "✨"] },
  { id: "bowdown", kind: "emote", name: "Bow Down", icon: "🫅", detail: "Bow down", price: 250, fx: "pulse", particles: ["👑", "✨"] },
];

/** Animated rings around the avatar, seen by everyone in the room. Look lives in globals.css (.frame-*). */
export const FRAMES: StoreItem[] = [
  { id: "frame-gold", kind: "frame", name: "Gold Ring", icon: "🥇", detail: "A shining gold ring", price: 100 },
  { id: "frame-neon", kind: "frame", name: "Neon Pulse", icon: "💠", detail: "Glows like a sign", price: 150 },
  { id: "frame-rainbow", kind: "frame", name: "Rainbow Spin", icon: "🌈", detail: "Every colour, always spinning", price: 200 },
  { id: "frame-fire", kind: "frame", name: "Blazing", icon: "🔥", detail: "A ring of flames", price: 250, particles: ["🔥"] },
  { id: "frame-ice", kind: "frame", name: "Frostbite", icon: "❄️", detail: "Ice with a snowflake orbit", price: 250, particles: ["❄️"] },
  { id: "frame-hearts", kind: "frame", name: "Lovestruck", icon: "💞", detail: "Hearts circle your face", price: 300, particles: ["💗"] },
  { id: "frame-galaxy", kind: "frame", name: "Galaxy", icon: "🌌", detail: "A star in orbit", price: 350, particles: ["⭐"] },
  { id: "frame-storm", kind: "frame", name: "Thunderstorm", icon: "⚡", detail: "Two rings of lightning", price: 400, particles: ["⚡"] },
  { id: "frame-royal", kind: "frame", name: "Royal", icon: "👑", detail: "Spinning gold and a crown", price: 500, topper: "👑" },
];

/** Animated name styles, seen by everyone in the room. Look lives in globals.css (.name-fx-*). */
export const NAME_EFFECTS: StoreItem[] = [
  { id: "name-gold", kind: "nameFx", name: "Gold Shine", icon: "✨", detail: "A gold shine sweeps your name", price: 120 },
  { id: "name-neon", kind: "nameFx", name: "Neon Glow", icon: "💡", detail: "Your name glows and flickers", price: 150 },
  { id: "name-ice", kind: "nameFx", name: "Frosty", icon: "🧊", detail: "Icy blue shimmer", price: 150 },
  { id: "name-rainbow", kind: "nameFx", name: "Rainbow", icon: "🌈", detail: "Colours flow through your name", price: 200 },
  { id: "name-fire", kind: "nameFx", name: "Hot Streak", icon: "🔥", detail: "Flames ripple through your name", price: 200 },
  { id: "name-glitch", kind: "nameFx", name: "Glitch", icon: "👾", detail: "Your name glitches out", price: 300 },
];

/** Animated badges shown after the player's name. Motion lives in globals.css (.badge-fx-*). */
export const BADGES: StoreItem[] = [
  { id: "badge-star", kind: "badge", name: "Rising Star", icon: "⭐", detail: "Twinkles", price: 60 },
  { id: "badge-heart", kind: "badge", name: "Big Heart", icon: "❤️", detail: "Beats", price: 60 },
  { id: "badge-bolt", kind: "badge", name: "Speedy", icon: "⚡", detail: "Flashes", price: 80 },
  { id: "badge-fire", kind: "badge", name: "Hot Hand", icon: "🔥", detail: "Flickers", price: 120 },
  { id: "badge-skull", kind: "badge", name: "Menace", icon: "💀", detail: "Wobbles", price: 150 },
  { id: "badge-diamond", kind: "badge", name: "Diamond", icon: "💎", detail: "Spins and shines", price: 200 },
  { id: "badge-goat", kind: "badge", name: "GOAT", icon: "🐐", detail: "Hops", price: 250 },
  { id: "badge-crown", kind: "badge", name: "King", icon: "👑", detail: "Bobs like royalty", price: 300 },
];

export const STORE_ITEMS: StoreItem[] = [...AVATARS, ...EMOTES, ...FRAMES, ...NAME_EFFECTS, ...BADGES];

const ITEMS_BY_ID = new Map(STORE_ITEMS.map((item) => [item.id, item]));

export const DEFAULT_AVATAR_ID = "smiley";

/** Coins a signed-in player gets for a finished online game (see supabase/schema.sql for the daily cap). */
export const COINS_FOR_WIN = 10;
export const COINS_FOR_DRAW = 3;
export const DAILY_GAME_COIN_CAP = 200;
/** Coins a new account starts with: enough for a few shop items, not the whole shop. */
export const STARTING_COINS = 1000;

/**
 * Daily login reward: coins for day 1, 2, 3 ... of a streak of daily visits (UTC days).
 * After the last day the week starts over. Missing a day starts again at day 1.
 * The server passes this list to claim_daily_reward(), so the browser can't pick its own reward.
 */
export const DAILY_REWARDS = [10, 15, 20, 25, 30, 40, 60];

/** Coins for streak day `streak` (1-based). */
export function dailyRewardFor(streak: number): number {
  const day = (Math.max(streak, 1) - 1) % DAILY_REWARDS.length;
  return DAILY_REWARDS[day];
}

export function getStoreItem(id: unknown): StoreItem | undefined {
  return typeof id === "string" ? ITEMS_BY_ID.get(id) : undefined;
}

export function getAvatar(id: string | undefined): StoreItem {
  const item = id ? ITEMS_BY_ID.get(id) : undefined;
  return item?.kind === "avatar" ? item : AVATARS[0];
}

const SLOT_KIND: Record<CosmeticSlot, ItemKind> = { frame: "frame", nameFx: "nameFx", badge: "badge" };

/** The item for a cosmetic slot, or undefined when the id is missing or of another kind. */
export function getCosmetic(slot: CosmeticSlot, id: string | null | undefined): StoreItem | undefined {
  const item = id ? ITEMS_BY_ID.get(id) : undefined;
  return item?.kind === SLOT_KIND[slot] ? item : undefined;
}

export function isCosmeticSlot(value: unknown): value is CosmeticSlot {
  return typeof value === "string" && (COSMETIC_SLOTS as string[]).includes(value);
}

export function isFreeItem(item: StoreItem): boolean {
  return item.price === 0;
}
