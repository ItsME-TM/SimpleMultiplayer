import "server-only";
import { AVATARS, getCosmetic, getStoreItem, isCosmeticSlot, isFreeItem, type CosmeticSlot } from "@/lib/store/catalog";
import type { Account, PlayerLook } from "@/lib/store/account";
import { RoomError } from "./roomError";
import { getSupabaseAdmin } from "./supabaseAdmin";

const BEARER_PREFIX = "Bearer ";
const MAX_TOKEN_LENGTH = 4096;

/**
 * The signed-in user's id from the request's `Authorization: Bearer <access token>` header,
 * checked with Supabase Auth. null for guests (no header) or an expired/invalid token.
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
  if (error || !data.user) {
    return null;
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
}

/** Profile column for each cosmetic slot. */
const SLOT_COLUMN: Record<CosmeticSlot, "frame" | "name_fx" | "badge"> = { frame: "frame", nameFx: "name_fx", badge: "badge" };

/** The cosmetics a profile wears, skipping ids the catalog no longer knows. */
function lookOf(profile: ProfileRow): PlayerLook {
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
    .upsert({ id: userId }, { onConflict: "id", ignoreDuplicates: true });
  if (insertError) {
    throw new RoomError("Could not load your account.", 500, insertError.message);
  }

  const { data, error } = await supabase.from("profiles").select("coins, avatar, frame, name_fx, badge").eq("id", userId).single();
  if (error || !data) {
    throw new RoomError("Could not load your account.", 500, error?.message);
  }
  return data as ProfileRow;
}

async function loadOwnedItemIds(userId: string): Promise<string[]> {
  const { data, error } = await getSupabaseAdmin().from("owned_items").select("item_id").eq("user_id", userId);
  if (error) {
    throw new RoomError("Could not load your items.", 500, error.message);
  }
  return (data ?? []).map((row) => row.item_id as string);
}

export async function getAccount(userId: string): Promise<Account> {
  const [profile, ownedItemIds] = await Promise.all([loadProfile(userId), loadOwnedItemIds(userId)]);
  return { coins: profile.coins, avatar: profile.avatar, ownedItemIds, ...lookOf(profile) };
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
