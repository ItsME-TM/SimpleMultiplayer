import { makeMove, parsePlayerCredentials } from "@/lib/server/roomService";
import { handleRoute, readJsonBody } from "@/lib/server/routeHelpers";
import { requireRoomActionSlot } from "@/lib/server/rateLimit";

/** POST /api/rooms/:code/move - play a move. Body: { player, move }. Returns { room, view }. */
export async function POST(request: Request, context: RouteContext<"/api/rooms/[code]/move">) {
  return handleRoute(async () => {
    const { code } = await context.params;
    requireRoomActionSlot(request, "move");
    const body = await readJsonBody(request);
    const player = parsePlayerCredentials(body.player);

    // `view` is the mover's own secret view after the move (null for games without one).
    return makeMove(code, player, body.move);
  });
}
