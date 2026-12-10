/**
 * Everything players can own: avatars (characters shown on their player card)
 * and emotes (reactions they can send mid-game). Client-safe: the server reads
 * the same prices, so a buyer can never choose their own price.
 */

export type ItemKind = "avatar" | "emote";

export interface StoreItem {
  id: string;
  kind: ItemKind;
  name: string;
  /** Emoji shown for the item. */
  icon: string;
  /** Avatars: background colour of the badge. Emotes: the bubble text. */
  detail: string;
  /** 0 = free for everyone, guests included. */
  price: number;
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
  { id: "thumbs", kind: "emote", name: "Nice", icon: "👍", detail: "Nice one!", price: 0 },
  { id: "gg", kind: "emote", name: "GG", icon: "🤝", detail: "Good game!", price: 0 },
  { id: "hi", kind: "emote", name: "Hello", icon: "👋", detail: "Hi there!", price: 0 },
  { id: "laugh", kind: "emote", name: "LOL", icon: "😂", detail: "HAHAHA", price: 30 },
  { id: "mock", kind: "emote", name: "Too Easy", icon: "😜", detail: "Too easy!", price: 40 },
  { id: "sad", kind: "emote", name: "Sad", icon: "😢", detail: "Noooo…", price: 30 },
  { id: "rage", kind: "emote", name: "Rage", icon: "😤", detail: "Grrrr!", price: 40 },
  { id: "think", kind: "emote", name: "Hmm", icon: "🤔", detail: "Hmmm…", price: 30 },
  { id: "shock", kind: "emote", name: "Shock", icon: "😱", detail: "No way!", price: 40 },
  { id: "cool", kind: "emote", name: "Cool", icon: "😎", detail: "Stay cool", price: 50 },
  { id: "sleep", kind: "emote", name: "Sleepy", icon: "😴", detail: "Your turn… zzz", price: 50 },
  { id: "clown", kind: "emote", name: "Clown", icon: "🤡", detail: "Nice move, clown", price: 60 },
  { id: "skull", kind: "emote", name: "I'm Dead", icon: "💀", detail: "I'm dead 💀", price: 60 },
  { id: "flex", kind: "emote", name: "Flex", icon: "💪", detail: "Built different", price: 80 },
  { id: "trophy", kind: "emote", name: "Winner", icon: "🏆", detail: "Champion!", price: 100 },
  { id: "loser", kind: "emote", name: "L", icon: "🫵", detail: "Take the L", price: 100 },
  { id: "crybaby", kind: "emote", name: "Cry Baby", icon: "🍼", detail: "Need a tissue?", price: 120 },
  { id: "fire", kind: "emote", name: "On Fire", icon: "🔥", detail: "I'm on fire!", price: 150 },
];

export const STORE_ITEMS: StoreItem[] = [...AVATARS, ...EMOTES];

const ITEMS_BY_ID = new Map(STORE_ITEMS.map((item) => [item.id, item]));

export const DEFAULT_AVATAR_ID = "smiley";

/** Coins a signed-in player gets for a finished online game (see supabase/schema.sql for the daily cap). */
export const COINS_FOR_WIN = 10;
export const COINS_FOR_DRAW = 3;
export const DAILY_GAME_COIN_CAP = 200;
export const STARTING_COINS = 50;

export function getStoreItem(id: unknown): StoreItem | undefined {
  return typeof id === "string" ? ITEMS_BY_ID.get(id) : undefined;
}

export function getAvatar(id: string | undefined): StoreItem {
  const item = id ? ITEMS_BY_ID.get(id) : undefined;
  return item?.kind === "avatar" ? item : AVATARS[0];
}

export function isFreeItem(item: StoreItem): boolean {
  return item.price === 0;
}
