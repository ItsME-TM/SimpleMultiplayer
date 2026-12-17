import "server-only";
import { CHAT_MESSAGE_MAX_LENGTH, chatMessageOf, type ChatMessage, type FriendMessageRow } from "@/lib/chat/types";
import { chatPayload } from "@/lib/push/shared";
import { PLAYER_NAME_MAX_LENGTH } from "@/lib/rooms/types";
import { UNNAMED_PLAYER } from "./accountService";
import { areFriends } from "./friendsService";
import { queuePush } from "./pushService";
import { RoomError } from "./roomError";
import { getSupabaseAdmin } from "./supabaseAdmin";

/** How much history a chat opens with. */
const HISTORY_LIMIT = 100;
/** Messages one player may send per minute, across all chats. Stops accidental floods. */
const MAX_MESSAGES_PER_MINUTE = 30;
const MESSAGE_COLUMNS = "id, sender_id, recipient_id, sender_name, body, created_at, read_at";

function pairFilter(userId: string, friendId: string): string {
  return `and(sender_id.eq.${userId},recipient_id.eq.${friendId}),and(sender_id.eq.${friendId},recipient_id.eq.${userId})`;
}

async function requireFriend(userId: string, friendId: string): Promise<void> {
  if (!(await areFriends(userId, friendId))) {
    throw new RoomError("You can only chat with friends.", 403);
  }
}

/** Marks everything `friendId` sent me as read. */
export async function markChatRead(userId: string, friendId: string): Promise<void> {
  const { error } = await getSupabaseAdmin()
    .from("friend_messages")
    .update({ read_at: new Date().toISOString() })
    .eq("sender_id", friendId)
    .eq("recipient_id", userId)
    .is("read_at", null);
  if (error) {
    throw new RoomError("Could not update the chat.", 500, error.message);
  }
}

/** The latest messages with a friend, oldest first, and marks theirs as read. */
export async function listChat(userId: string, friendId: string): Promise<ChatMessage[]> {
  await requireFriend(userId, friendId);
  const { data, error } = await getSupabaseAdmin()
    .from("friend_messages")
    .select(MESSAGE_COLUMNS)
    .or(pairFilter(userId, friendId))
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(HISTORY_LIMIT);
  if (error) {
    throw new RoomError("Could not load the chat.", 500, error.message);
  }
  await markChatRead(userId, friendId);
  return (data as FriendMessageRow[]).reverse().map((row) => chatMessageOf(row, userId));
}

export async function sendChatMessage(userId: string, friendId: string, rawBody: unknown): Promise<ChatMessage> {
  const body = typeof rawBody === "string" ? rawBody.trim() : "";
  if (body.length === 0) {
    throw new RoomError("Type a message first.", 400);
  }
  if (body.length > CHAT_MESSAGE_MAX_LENGTH) {
    throw new RoomError(`Messages can be up to ${CHAT_MESSAGE_MAX_LENGTH} characters.`, 400);
  }
  await requireFriend(userId, friendId);

  const supabase = getSupabaseAdmin();
  const since = new Date(Date.now() - 60 * 1000).toISOString();
  const [{ count, error: countError }, { data: profile, error: profileError }] = await Promise.all([
    supabase.from("friend_messages").select("id", { count: "exact", head: true }).eq("sender_id", userId).gt("created_at", since),
    supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle(),
  ]);
  if (countError || profileError) {
    throw new RoomError("Could not send the message.", 500, countError?.message ?? profileError?.message);
  }
  if ((count ?? 0) >= MAX_MESSAGES_PER_MINUTE) {
    throw new RoomError("You're sending messages very fast. Wait a moment.", 429);
  }

  const senderName = ((profile?.display_name as string | null) ?? UNNAMED_PLAYER).slice(0, PLAYER_NAME_MAX_LENGTH);
  const { data, error } = await supabase
    .from("friend_messages")
    .insert({ sender_id: userId, recipient_id: friendId, sender_name: senderName, body })
    .select(MESSAGE_COLUMNS)
    .single();
  if (error || !data) {
    throw new RoomError("Could not send the message.", 500, error?.message);
  }
  queuePush(friendId, "messages", () => chatPayload(senderName, userId, body));
  return chatMessageOf(data as FriendMessageRow, userId);
}
