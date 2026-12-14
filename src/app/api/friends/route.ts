import { requireUserId } from "@/lib/server/accountService";
import {
  addFriendByCode,
  answerFriend,
  isFriendAction,
  listFriends,
  parseUserId,
  sendFriendRequest,
} from "@/lib/server/friendsService";
import { RoomError } from "@/lib/server/roomError";
import { findMemberUser, parsePlayerCredentials } from "@/lib/server/roomService";
import { handleRoute, readJsonBody } from "@/lib/server/routeHelpers";

/** GET /api/friends - my friends and open friend requests. Needs a Bearer token. */
export async function GET(request: Request) {
  return handleRoute(async () => {
    const userId = await requireUserId(request);
    return { friends: await listFriends(userId) };
  });
}

/**
 * POST /api/friends - ask someone to be friends. Needs a Bearer token.
 * Body: { friendCode } or, for someone you're playing with, { roomCode, player, playerId }.
 */
export async function POST(request: Request) {
  return handleRoute(async () => {
    const userId = await requireUserId(request);
    const body = await readJsonBody(request);

    let result;
    if (typeof body.roomCode === "string") {
      const player = parsePlayerCredentials(body.player);
      const otherUserId = await findMemberUser(body.roomCode, player, body.playerId);
      result = await sendFriendRequest(userId, otherUserId);
    } else {
      result = await addFriendByCode(userId, body.friendCode);
    }
    return { result, friends: await listFriends(userId) };
  });
}

/** PATCH /api/friends - answer or end a friendship. Body: { friendId, action: "accept" | "decline" | "remove" }. */
export async function PATCH(request: Request) {
  return handleRoute(async () => {
    const userId = await requireUserId(request);
    const body = await readJsonBody(request);
    if (!isFriendAction(body.action)) {
      throw new RoomError("Unknown action.", 400);
    }
    await answerFriend(userId, parseUserId(body.friendId), body.action);
    return { friends: await listFriends(userId) };
  });
}
