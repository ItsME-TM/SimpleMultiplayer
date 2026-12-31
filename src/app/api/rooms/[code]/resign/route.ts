import { parsePlayerCredentials, resignGame } from "@/lib/server/roomService";
import { handleRoute, readJsonBody } from "@/lib/server/routeHelpers";
import { requireRoomActionSlot } from "@/lib/server/rateLimit";

/** POST /api/rooms/:code/resign - give up a two-player game, so the other player wins. Body: { player } */
export async function POST(request: Request, context: RouteContext<"/api/rooms/[code]/resign">) {
  return handleRoute(async () => {
    const { code } = await context.params;
    requireRoomActionSlot(request, "resign");
    const body = await readJsonBody(request);
    const player = parsePlayerCredentials(body.player);

    const room = await resignGame(code, player);
    return { room };
  });
}
