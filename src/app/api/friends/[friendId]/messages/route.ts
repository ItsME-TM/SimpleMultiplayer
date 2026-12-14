import { requireUserId } from "@/lib/server/accountService";
import { listChat, sendChatMessage } from "@/lib/server/chatService";
import { parseUserId } from "@/lib/server/friendsService";
import { handleRoute, readJsonBody } from "@/lib/server/routeHelpers";

/** GET /api/friends/:friendId/messages - recent chat with a friend (oldest first); marks theirs read. Needs a Bearer token. */
export async function GET(request: Request, context: RouteContext<"/api/friends/[friendId]/messages">) {
  return handleRoute(async () => {
    const { friendId } = await context.params;
    const userId = await requireUserId(request);
    return { messages: await listChat(userId, parseUserId(friendId)) };
  });
}

/** POST /api/friends/:friendId/messages - send a friend a message. Body: { body }. Needs a Bearer token. */
export async function POST(request: Request, context: RouteContext<"/api/friends/[friendId]/messages">) {
  return handleRoute(async () => {
    const { friendId } = await context.params;
    const userId = await requireUserId(request);
    const body = await readJsonBody(request);
    return { message: await sendChatMessage(userId, parseUserId(friendId), body.body) };
  });
}
