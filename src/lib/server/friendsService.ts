import "server-only";
import { friendAcceptedPayload, friendRequestPayload } from "@/lib/push/shared";
import type { PublicPlayer } from "@/lib/store/account";
import { PUBLIC_PROFILE_COLUMNS, publicPlayerOf, requireProfile, type PublicProfileRow } from "./accountService";
import { displayNameOf, queuePush } from "./pushService";
import { RoomError } from "./roomError";
import { getSupabaseAdmin } from "./supabaseAdmin";
import { takeSlot } from "./rateLimit";

/** Friend requests one account may send per hour, and how often the same person can be notified. */
const MAX_FRIEND_REQUESTS = 20;
const FRIEND_REQUEST_WINDOW_MS = 60 * 60 * 1000;
const FRIEND_PUSH_GAP_MS = 12 * 60 * 60 * 1000;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FRIEND_CODE_PATTERN = /^[A-Z0-9]{8}$/;
/** Plenty for a games site, and keeps the friends page one quick query. */
const MAX_FRIENDS = 200;

export interface FriendsList {
  friends: PublicPlayer[];
  /** Requests other players sent to me, waiting for my answer. */
  incoming: PublicPlayer[];
  /** Requests I sent that are still waiting. */
  outgoing: PublicPlayer[];
  /** Unread chat messages per friend id; friends with none are left out. */
  unread: Record<string, number>;
}

/** What happened when asking to be friends. "accepted" means they had already asked us. */
export type FriendRequestResult = "requested" | "accepted" | "already_requested" | "already_friends";

export type FriendAction = "accept" | "decline" | "remove";

interface FriendshipRow {
  requester_id: string;
  addressee_id: string;
  status: "pending" | "accepted";
}

export function parseUserId(rawId: unknown): string {
  if (typeof rawId !== "string" || !UUID_PATTERN.test(rawId)) {
    throw new RoomError("Unknown player.", 400);
  }
  return rawId;
}

export function isFriendAction(value: unknown): value is FriendAction {
  return value === "accept" || value === "decline" || value === "remove";
}

async function loadFriendships(userId: string): Promise<FriendshipRow[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("friendships")
    .select("requester_id, addressee_id, status")
    .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`)
    .limit(MAX_FRIENDS * 2);
  if (error) {
    throw new RoomError("Could not load your friends.", 500, error.message);
  }
  return (data ?? []) as FriendshipRow[];
}

async function loadPublicPlayers(userIds: string[]): Promise<Map<string, PublicPlayer>> {
  if (userIds.length === 0) {
    return new Map();
  }
  const { data, error } = await getSupabaseAdmin().from("profiles").select(PUBLIC_PROFILE_COLUMNS).in("id", userIds);
  if (error) {
    throw new RoomError("Could not load your friends.", 500, error.message);
  }
  return new Map((data as PublicProfileRow[]).map((row) => [row.id, publicPlayerOf(row)]));
}

/** Unread chat message counts per sender id. */
async function loadUnreadCounts(userId: string): Promise<Record<string, number>> {
  const { data, error } = await getSupabaseAdmin()
    .from("friend_messages")
    .select("sender_id")
    .eq("recipient_id", userId)
    .is("read_at", null)
    .limit(1000);
  if (error) {
    throw new RoomError("Could not load your messages.", 500, error.message);
  }
  const counts: Record<string, number> = {};
  for (const row of data ?? []) {
    const senderId = row.sender_id as string;
    counts[senderId] = (counts[senderId] ?? 0) + 1;
  }
  return counts;
}

export async function listFriends(userId: string): Promise<FriendsList> {
  const [rows, unread] = await Promise.all([loadFriendships(userId), loadUnreadCounts(userId)]);
  const otherOf = (row: FriendshipRow) => (row.requester_id === userId ? row.addressee_id : row.requester_id);
  const players = await loadPublicPlayers(rows.map(otherOf));
  const pick = (filter: (row: FriendshipRow) => boolean) =>
    rows
      .filter(filter)
      .flatMap((row) => players.get(otherOf(row)) ?? [])
      .sort((a, b) => a.name.localeCompare(b.name));

  return {
    friends: pick((row) => row.status === "accepted"),
    incoming: pick((row) => row.status === "pending" && row.addressee_id === userId),
    outgoing: pick((row) => row.status === "pending" && row.requester_id === userId),
    unread,
  };
}

/** True when the two players are friends (an accepted request either way). */
export async function areFriends(userId: string, otherId: string): Promise<boolean> {
  const { data, error } = await getSupabaseAdmin()
    .from("friendships")
    .select("status")
    .or(
      `and(requester_id.eq.${userId},addressee_id.eq.${otherId}),and(requester_id.eq.${otherId},addressee_id.eq.${userId})`,
    )
    .eq("status", "accepted")
    .maybeSingle();
  if (error) {
    throw new RoomError("Could not check your friends.", 500, error.message);
  }
  return Boolean(data);
}

/** Asks `toUserId` to be friends (or accepts, if they already asked). */
export async function sendFriendRequest(userId: string, toUserId: string): Promise<FriendRequestResult> {
  if (userId === toUserId) {
    throw new RoomError("That's you! Add someone else.", 400);
  }
  await requireProfile(userId);
  if (!takeSlot(`friend-request:${userId}`, MAX_FRIEND_REQUESTS, FRIEND_REQUEST_WINDOW_MS)) {
    throw new RoomError("You've sent lots of friend requests. Wait a while, then try again.", 429);
  }

  const { data, error } = await getSupabaseAdmin().rpc("send_friend_request", { p_from: userId, p_to: toUserId });
  if (error) {
    if (error.message.includes("too_many_requests")) {
      throw new RoomError("You have lots of unanswered requests. Wait for some answers first.", 429);
    }
    if (error.code === "23503") {
      throw new RoomError("That player doesn't have an account yet.", 404);
    }
    throw new RoomError("Could not send the friend request.", 500, error.message);
  }
  const result = data as FriendRequestResult;
  // Asking, cancelling and asking again must not ring their phone every time.
  if (result === "requested" && takeSlot(`friend-push:${userId}:${toUserId}`, 1, FRIEND_PUSH_GAP_MS)) {
    queuePush(toUserId, "friends", async () => friendRequestPayload(await displayNameOf(userId)));
  } else if (result === "accepted") {
    // They had already asked us, so this request said yes to theirs.
    queuePush(toUserId, "friends", async () => friendAcceptedPayload(await displayNameOf(userId)));
  }
  return result;
}

/** Asks the player behind a friend code to be friends. */
export async function addFriendByCode(userId: string, rawCode: unknown): Promise<FriendRequestResult> {
  const code = typeof rawCode === "string" ? rawCode.trim().toUpperCase() : "";
  if (!FRIEND_CODE_PATTERN.test(code)) {
    throw new RoomError("Friend codes are 8 letters and numbers, like K7QM2XPA.", 400);
  }

  const { data, error } = await getSupabaseAdmin().from("profiles").select("id").eq("friend_code", code).maybeSingle();
  if (error) {
    throw new RoomError("Could not look up that code.", 500, error.message);
  }
  if (!data) {
    throw new RoomError("No player has that friend code. Check it and try again.", 404);
  }
  return sendFriendRequest(userId, data.id as string);
}

/** Accepts or declines a request sent to me, cancels one I sent, or removes a friend. */
export async function answerFriend(userId: string, friendId: string, action: FriendAction): Promise<void> {
  const supabase = getSupabaseAdmin();

  if (action === "accept") {
    const { data, error } = await supabase
      .from("friendships")
      .update({ status: "accepted", responded_at: new Date().toISOString() })
      .eq("requester_id", friendId)
      .eq("addressee_id", userId)
      .eq("status", "pending")
      .select("requester_id");
    if (error) {
      throw new RoomError("Could not accept the request.", 500, error.message);
    }
    if (data && data.length > 0) {
      queuePush(friendId, "friends", async () => friendAcceptedPayload(await displayNameOf(userId)));
    }
    return;
  }

  // Decline, cancel and remove all end the friendship, whoever asked first.
  const { error } = await supabase
    .from("friendships")
    .delete()
    .or(
      `and(requester_id.eq.${userId},addressee_id.eq.${friendId}),and(requester_id.eq.${friendId},addressee_id.eq.${userId})`,
    );
  if (error) {
    throw new RoomError("Could not update your friends.", 500, error.message);
  }
}
