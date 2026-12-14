import type { ChatMessage } from "@/lib/chat/types";
import type { Leaderboard } from "@/lib/leaderboard/types";
import type { PlayerCredentials } from "@/lib/rooms/types";
import type { PublicPlayer } from "@/lib/store/account";
import { getAccessToken } from "./auth";

/** Browser side of leaderboards, friends and room invites. */

const FALLBACK_ERROR = "Something went wrong. Please try again.";

export interface FriendsList {
  friends: PublicPlayer[];
  incoming: PublicPlayer[];
  outgoing: PublicPlayer[];
  /** Unread chat messages per friend id. */
  unread: Record<string, number>;
}

export type FriendRequestResult = "requested" | "accepted" | "already_requested" | "already_friends";
export type FriendAction = "accept" | "decline" | "remove";

async function request<T>(method: "GET" | "POST" | "PATCH", path: string, body?: unknown, needsLogin = true): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const accessToken = await getAccessToken();
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  } else if (needsLogin) {
    throw new Error("Please sign in first.");
  }

  const response = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const data: (T & { error?: string }) | null = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new Error(data?.error ?? FALLBACK_ERROR);
  }
  return data;
}

/** `gameType` null = every game, ranked by wins. Signed-in viewers also get their own rank. */
export async function fetchLeaderboard(gameType: string | null): Promise<Leaderboard> {
  const query = gameType ? `?game=${encodeURIComponent(gameType)}` : "";
  const data = await request<{ leaderboard: Leaderboard }>("GET", `/api/leaderboard${query}`, undefined, false);
  return data.leaderboard;
}

export async function fetchFriends(): Promise<FriendsList> {
  return (await request<{ friends: FriendsList }>("GET", "/api/friends")).friends;
}

export function addFriendByCode(friendCode: string): Promise<{ result: FriendRequestResult; friends: FriendsList }> {
  return request("POST", "/api/friends", { friendCode });
}

/** Adds someone you're in a room with. `playerId` is their player id in that room. */
export function addFriendFromRoom(
  roomCode: string,
  player: PlayerCredentials,
  playerId: string,
): Promise<{ result: FriendRequestResult; friends: FriendsList }> {
  return request("POST", "/api/friends", { roomCode, player, playerId });
}

export async function answerFriend(friendId: string, action: FriendAction): Promise<FriendsList> {
  return (await request<{ friends: FriendsList }>("PATCH", "/api/friends", { friendId, action })).friends;
}

export async function inviteFriend(roomCode: string, player: PlayerCredentials, friendId: string): Promise<void> {
  await request("POST", `/api/rooms/${encodeURIComponent(roomCode)}/invite`, { player, friendId });
}

function chatPath(friendId: string, action: "messages" | "read"): string {
  return `/api/friends/${encodeURIComponent(friendId)}/${action}`;
}

/** Recent messages with a friend, oldest first. Also marks their messages as read. */
export async function fetchChat(friendId: string): Promise<ChatMessage[]> {
  return (await request<{ messages: ChatMessage[] }>("GET", chatPath(friendId, "messages"))).messages;
}

export async function sendChatMessage(friendId: string, body: string): Promise<ChatMessage> {
  return (await request<{ message: ChatMessage }>("POST", chatPath(friendId, "messages"), { body })).message;
}

export async function markChatRead(friendId: string): Promise<void> {
  await request("POST", chatPath(friendId, "read"), {});
}

/** A friendly line for the result of a friend request. */
export function friendRequestMessage(result: FriendRequestResult, name?: string): string {
  switch (result) {
    case "requested":
      return name ? `Request sent to ${name}.` : "Friend request sent.";
    case "accepted":
      return name ? `You and ${name} are now friends!` : "You're now friends!";
    case "already_requested":
      return "Request already sent. Waiting for an answer.";
    case "already_friends":
      return name ? `${name} is already your friend.` : "You're already friends.";
  }
}
