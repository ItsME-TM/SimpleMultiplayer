import { leaveRoom, parsePlayerCredentials } from "@/lib/server/roomService";
import { handleRoute, readJsonBody } from "@/lib/server/routeHelpers";
import { requireRoomActionSlot } from "@/lib/server/rateLimit";

/** POST /api/rooms/:code/leave - leave the room for good. Body: { player } */
export async function POST(request: Request, context: RouteContext<"/api/rooms/[code]/leave">) {
  return handleRoute(async () => {
    const { code } = await context.params;
    requireRoomActionSlot(request, "leave");
    const body = await readJsonBody(request);
    const player = parsePlayerCredentials(body.player);

    const room = await leaveRoom(code, player);
    return { room };
  });
}
