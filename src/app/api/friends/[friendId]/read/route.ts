import { requireUserId } from "@/lib/server/accountService";
import { markChatRead } from "@/lib/server/chatService";
import { parseUserId } from "@/lib/server/friendsService";
import { handleRoute } from "@/lib/server/routeHelpers";

/** POST /api/friends/:friendId/read - mark a friend's messages as read (chat is open). Needs a Bearer token. */
export async function POST(request: Request, context: RouteContext<"/api/friends/[friendId]/read">) {
  return handleRoute(async () => {
    const { friendId } = await context.params;
    const userId = await requireUserId(request);
    await markChatRead(userId, parseUserId(friendId));
    return { ok: true };
  });
}
