import { isGameType } from "@/lib/games/catalog";
import { getUserIdFromRequest } from "@/lib/server/accountService";
import { RoomError } from "@/lib/server/roomError";
import { createRoom, parsePlayerCredentials } from "@/lib/server/roomService";
import { handleRoute, readJsonBody } from "@/lib/server/routeHelpers";

/**
 * POST /api/rooms - create a room. Body: { gameType?, player }.
 * Without a gameType the room opens as a lobby where friends pick games together.
 * Optional Bearer token links a signed-in user.
 */
export async function POST(request: Request) {
  return handleRoute(async () => {
    const body = await readJsonBody(request);
    const gameType = body.gameType ?? null;
    if (gameType !== null && !isGameType(gameType)) {
      throw new RoomError("Unknown game.", 400);
    }

    const player = parsePlayerCredentials(body.player);
    const room = await createRoom(gameType, player, await getUserIdFromRequest(request));
    return { room };
  });
}
