import { parsePlayerCredentials, returnToLobby } from "@/lib/server/roomService";
import { handleRoute, readJsonBody } from "@/lib/server/routeHelpers";
import { requireRoomActionSlot } from "@/lib/server/rateLimit";

/** POST /api/rooms/:code/lobby - end the game and go back to picking the next one. Body: { player } */
export async function POST(request: Request, context: RouteContext<"/api/rooms/[code]/lobby">) {
  return handleRoute(async () => {
    const { code } = await context.params;
    requireRoomActionSlot(request, "lobby");
    const body = await readJsonBody(request);
    const player = parsePlayerCredentials(body.player);

    const room = await returnToLobby(code, player);
    return { room };
  });
}
