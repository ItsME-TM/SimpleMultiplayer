import { requireUserId } from "@/lib/server/accountService";
import { parseUserId } from "@/lib/server/friendsService";
import { inviteFriend, parsePlayerCredentials } from "@/lib/server/roomService";
import { handleRoute, readJsonBody } from "@/lib/server/routeHelpers";
import { requireRoomActionSlot } from "@/lib/server/rateLimit";

/** POST /api/rooms/:code/invite - invite a friend into this room. Body: { player, friendId }. Needs a Bearer token. */
export async function POST(request: Request, context: RouteContext<"/api/rooms/[code]/invite">) {
  return handleRoute(async () => {
    const { code } = await context.params;
    requireRoomActionSlot(request, "invite");
    const userId = await requireUserId(request);
    const body = await readJsonBody(request);
    const player = parsePlayerCredentials(body.player);

    await inviteFriend(code, player, userId, parseUserId(body.friendId));
    return { ok: true };
  });
}
