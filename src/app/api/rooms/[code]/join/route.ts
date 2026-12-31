import { getUserIdFromRequest } from "@/lib/server/accountService";
import { joinRoom, parsePlayerCredentials } from "@/lib/server/roomService";
import { handleRoute, readJsonBody } from "@/lib/server/routeHelpers";
import { requireRoomActionSlot } from "@/lib/server/rateLimit";

/** POST /api/rooms/:code/join - take a seat in a room. Body: { player }. Optional Bearer token links a signed-in user. */
export async function POST(request: Request, context: RouteContext<"/api/rooms/[code]/join">) {
  return handleRoute(async () => {
    const { code } = await context.params;
    requireRoomActionSlot(request, "join");
    const body = await readJsonBody(request);
    const player = parsePlayerCredentials(body.player);

    const room = await joinRoom(code, player, await getUserIdFromRequest(request));
    return { room };
  });
}
