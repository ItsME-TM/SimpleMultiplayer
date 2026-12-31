import { isGameType } from "@/lib/games/catalog";
import { RoomError } from "@/lib/server/roomError";
import { parsePlayerCredentials, startGame } from "@/lib/server/roomService";
import { handleRoute, readJsonBody } from "@/lib/server/routeHelpers";
import { requireRoomActionSlot } from "@/lib/server/rateLimit";

/** POST /api/rooms/:code/start - start a game in the room. Body: { player, gameType, playerIds? } */
export async function POST(request: Request, context: RouteContext<"/api/rooms/[code]/start">) {
  return handleRoute(async () => {
    const { code } = await context.params;
    requireRoomActionSlot(request, "start");
    const body = await readJsonBody(request);
    const player = parsePlayerCredentials(body.player);
    if (!isGameType(body.gameType)) {
      throw new RoomError("Unknown game.", 400);
    }

    const room = await startGame(code, player, body.gameType, body.playerIds);
    return { room };
  });
}
