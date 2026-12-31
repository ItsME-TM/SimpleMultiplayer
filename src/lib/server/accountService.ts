import "server-only";
import { PLAYER_NAME_MAX_LENGTH } from "@/lib/rooms/types";
import {
  AVATARS,
  DAILY_REWARDS,
  dailyRewardFor,
  getCosmetic,
  getStoreItem,
  isCosmeticSlot,
  isFreeItem,
  STARTING_COINS,
  type CosmeticSlot,
} from "@/lib/store/catalog";
import type { Account, DailyRewardState, PlayerLook, PublicPlayer } from "@/lib/store/account";
import { RoomError } from "./roomError";
import { getSupabaseAdmin } from "./supabaseAdmin";

const BEARER_PREFIX = "Bearer ";
const MAX_TOKEN_LENGTH = 4096;

/**
 * The signed-in user's id from the request's `Authorization: Bearer <access token>` header,
 * checked with Supabase Auth. null for guests (no header). A token that Supabase turns down
 * (expired or signed out elsewhere) is an error, not a guest: otherwise a signed-in player would
 * quietly join as a guest and earn nothing, with no idea why.
 */
export async function getUserIdFromRequest(request: Request): Promise<string | null> {
  const header = request.headers.get("authorization");
  if (!header?.startsWith(BEARER_PREFIX)) {
    return null;
  }
  const accessToken = header.slice(BEARER_PREFIX.length).trim();
  if (accessToken.length === 0 || accessToken.length > MAX_TOKEN_LENGTH) {
    return null;
  }

  const { data, error } = await getSupabaseAdmin().auth.getUser(accessToken);
  if (error && typeof error.status === "number" && error.status >= 500) {
    throw new RoomError("Could not check your sign-in. Please try again.", 503, error.message);
  }
  if (error || !data.user) {
    throw new RoomError("Your sign-in has expired. Sign in again, or sign out to play as a guest.", 401);
  }
  return data.user.id;
}

export async function requireUserId(request: Request): Promise<string> {
  const userId = await getUserIdFromRequest(request);
  if (!userId) {
    throw new RoomError("Please sign in first.", 401);
  }
  return userId;
}

interface ProfileRow {
  coins: number;
  avatar: string;
  frame: string | null;
  name_fx: string | null;
  badge: string | null;
  display_name: string | null;
  friend_code: string;
  daily_streak: number;
  last_daily_claim: string | null;
}

const PROFILE_COLUMNS = "coins, avatar, frame, name_fx, badge, display_name, friend_code, daily_streak, last_daily_claim";

/** The columns other players may see: what someone wears and the name they go by. Never coins or email. */
export const PUBLIC_PROFILE_COLUMNS = "id, display_name, avatar, frame, name_fx, badge";

export interface PublicProfileRow {
  id: string;
  display_name: string | null;
  avatar: string;
  frame: string | null;
  name_fx: string | null;
  badge: string | null;
}

/** Shown for players who haven't played a room or set a name yet. */
export const UNNAMED_PLAYER = "Player";

/** Profile column for each cosmetic slot. */
const SLOT_COLUMN: Record<CosmeticSlot, "frame" | "name_fx" | "badge"> = { frame: "frame", nameFx: "name_fx", badge: "badge" };

/** The cosmetics a profile wears, skipping ids the catalog no longer knows. */
function lookOf(profile: Pick<ProfileRow, "frame" | "name_fx" | "badge">): PlayerLook {
  const look: PlayerLook = {};
  for (const slot of ["frame", "nameFx", "badge"] as const) {
    const item = getCosmetic(slot, profile[SLOT_COLUMN[slot]]);
    if (item) {
      look[slot] = item.id;
    }
  }
  return look;
}

/** Loads the user's profile, creating it (with starting coins) on their first visit. */
async function loadProfile(userId: string): Promise<ProfileRow> {
  const supabase = getSupabaseAdmin();
  const { error: insertError } = await supabase
    .from("profiles")
    .upsert({ id: userId, coins: STARTING_COINS }, { onConflict: "id", ignoreDuplicates: true });
  if (insertError) {
    throw new RoomError("Could not load your account.", 500, insertError.message);
  }

  const { data, error } = await supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", userId).single();
  if (error || !data) {
    throw new RoomError("Could not load your account.", 500, error?.message);
  }
  return data as ProfileRow;
}

/** Makes sure the user has a profile (created with starting coins on their first visit). */
export async function requireProfile(userId: string): Promise<void> {
  await loadProfile(userId);
}

async function loadOwnedItemIds(userId: string): Promise<string[]> {
  const { data, error } = await getSupabaseAdmin().from("owned_items").select("item_id").eq("user_id", userId);
  if (error) {
    throw new RoomError("Could not load your items.", 500, error.message);
  }
  return (data ?? []).map((row) => row.item_id as string);
}

/** "YYYY-MM-DD" in UTC, `daysAgo` days before now. Daily rewards follow UTC days, like the database. */
function utcDate(daysAgo = 0): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function dailyStateOf(profile: ProfileRow): DailyRewardState {
  const lastClaim = profile.last_daily_claim;
  if (lastClaim === utcDate()) {
    return { streak: profile.daily_streak, canClaim: false, nextReward: dailyRewardFor(profile.daily_streak + 1) };
  }
  // Claimed yesterday: the streak is still alive. Otherwise it starts again at day 1.
  const streak = lastClaim === utcDate(1) ? profile.daily_streak : 0;
  return { streak, canClaim: true, nextReward: dailyRewardFor(streak + 1) };
}

export async function getAccount(userId: string): Promise<Account> {
  const [profile, ownedItemIds] = await Promise.all([loadProfile(userId), loadOwnedItemIds(userId)]);
  return {
    coins: profile.coins,
    avatar: profile.avatar,
    ownedItemIds,
    displayName: profile.display_name,
    friendCode: profile.friend_code,
    daily: dailyStateOf(profile),
    ...lookOf(profile),
  };
}

/** Another player as leaderboards and friends lists show them. */
export function publicPlayerOf(row: PublicProfileRow): PublicPlayer {
  return { id: row.id, name: row.display_name ?? UNNAMED_PLAYER, avatar: row.avatar, ...lookOf(row) };
}

function cleanDisplayName(rawName: unknown): string {
  if (typeof rawName !== "string") {
    throw new RoomError("Please enter a name.", 400);
  }
  const name = rawName.trim();
  if (name.length === 0 || name.length > PLAYER_NAME_MAX_LENGTH) {
    throw new RoomError(`Name must be 1-${PLAYER_NAME_MAX_LENGTH} characters.`, 400);
  }
  return name;
}

/** Changes the name shown on leaderboards and to friends. */
export async function setDisplayName(userId: string, rawName: unknown): Promise<Account> {
  const name = cleanDisplayName(rawName);
  await loadProfile(userId);
  const { error } = await getSupabaseAdmin().from("profiles").update({ display_name: name }).eq("id", userId);
  if (error) {
    throw new RoomError("Could not change your name.", 500, error.message);
  }
  return getAccount(userId);
}

/**
 * The first time a signed-in player sits in a room, their room name becomes their leaderboard name,
 * so most players never need to set one. A name they chose later is never overwritten.
 * Best-effort: never fails the room action.
 */
export async function rememberDisplayName(userId: string, roomName: string): Promise<void> {
  const { error } = await getSupabaseAdmin()
    .from("profiles")
    .update({ display_name: roomName.slice(0, PLAYER_NAME_MAX_LENGTH) })
    .eq("id", userId)
    .is("display_name", null);
  if (error) {
    console.warn("Could not save display name:", error.message);
  }
}

/** Pays today's login reward. Returns the account after paying and the coins paid. */
export async function claimDailyReward(userId: string): Promise<{ account: Account; reward: number }> {
  await loadProfile(userId); // Make sure the profile exists before paying.
  const { data, error } = await getSupabaseAdmin().rpc("claim_daily_reward", {
    p_user_id: userId,
    p_rewards: DAILY_REWARDS,
  });

  if (error) {
    if (error.message.includes("already_claimed")) {
      throw new RoomError("You already took today's reward. Come back tomorrow!", 409);
    }
    throw new RoomError("Could not claim the reward.", 500, error.message);
  }

  const rows = data as { reward: number }[] | null;
  return { account: await getAccount(userId), reward: rows?.[0]?.reward ?? 0 };
}

/** What a signed-in player shows off in a room: avatar, frame, name effect and badge. Guests get nothing. */
export async function getLookForUser(userId: string | null): Promise<PlayerLook & { avatar?: string }> {
  if (!userId) {
    return {};
  }
  const profile = await loadProfile(userId);
  return { avatar: profile.avatar, ...lookOf(profile) };
}

export async function userOwnsItem(userId: string | null, itemId: string): Promise<boolean> {
  const item = getStoreItem(itemId);
  if (!item) {
    return false;
  }
  if (isFreeItem(item)) {
    return true;
  }
  if (!userId) {
    return false;
  }

  const { data, error } = await getSupabaseAdmin()
    .from("owned_items")
    .select("item_id")
    .eq("user_id", userId)
    .eq("item_id", itemId)
    .maybeSingle();
  if (error) {
    throw new RoomError("Could not check your items.", 500, error.message);
  }
  return Boolean(data);
}

export async function buyItem(userId: string, itemId: unknown): Promise<Account> {
  const item = getStoreItem(itemId);
  if (!item || isFreeItem(item)) {
    throw new RoomError("That item is not for sale.", 400);
  }

  await loadProfile(userId); // Make sure the profile exists before spending.
  const { error } = await getSupabaseAdmin().rpc("buy_item", {
    p_user_id: userId,
    p_item_id: item.id,
    p_price: item.price,
  });

  if (error) {
    if (error.message.includes("not_enough_coins")) {
      throw new RoomError("Not enough coins yet. Win some games!", 409);
    }
    // already_owned, or two taps racing each other: either way they own it now.
    if (!error.message.includes("already_owned") && error.code !== "23505") {
      throw new RoomError("Could not buy the item.", 500, error.message);
    }
  }

  return getAccount(userId);
}

export async function equipAvatar(userId: string, avatarId: unknown): Promise<Account> {
  const avatar = AVATARS.find((item) => item.id === avatarId);
  if (!avatar) {
    throw new RoomError("Unknown avatar.", 400);
  }
  if (!(await userOwnsItem(userId, avatar.id))) {
    throw new RoomError("Buy this avatar in the store first.", 403);
  }

  await loadProfile(userId);
  const { error } = await getSupabaseAdmin().from("profiles").update({ avatar: avatar.id }).eq("id", userId);
  if (error) {
    throw new RoomError("Could not change your avatar.", 500, error.message);
  }
  return getAccount(userId);
}


/** Wears a frame, name effect or badge the player owns, or takes it off (itemId null). */
export async function equipCosmetic(userId: string, slot: unknown, itemId: unknown): Promise<Account> {
  if (!isCosmeticSlot(slot)) {
    throw new RoomError("Unknown item type.", 400);
  }
  let value: string | null = null;
  if (itemId !== null) {
    const item = getCosmetic(slot, typeof itemId === "string" ? itemId : undefined);
    if (!item) {
      throw new RoomError("Unknown item.", 400);
    }
    if (!(await userOwnsItem(userId, item.id))) {
      throw new RoomError("Buy this in the store first.", 403);
    }
    value = item.id;
  }

  await loadProfile(userId);
  const { error } = await getSupabaseAdmin()
    .from("profiles")
    .update({ [SLOT_COLUMN[slot]]: value })
    .eq("id", userId);
  if (error) {
    throw new RoomError("Could not change your look.", 500, error.message);
  }
  return getAccount(userId);
}
