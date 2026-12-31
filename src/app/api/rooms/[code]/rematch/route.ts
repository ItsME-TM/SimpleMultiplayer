import { parsePlayerCredentials, startRematch } from "@/lib/server/roomService";
import { handleRoute, readJsonBody } from "@/lib/server/routeHelpers";
import { requireRoomActionSlot } from "@/lib/server/rateLimit";

/** POST /api/rooms/:code/rematch - reset a finished game. Body: { player } */
export async function POST(request: Request, context: RouteContext<"/api/rooms/[code]/rematch">) {
  return handleRoute(async () => {
    const { code } = await context.params;
    requireRoomActionSlot(request, "rematch");
    const body = await readJsonBody(request);
    const player = parsePlayerCredentials(body.player);

    const room = await startRematch(code, player);
    return { room };
  });
}
