import { isGameType } from "@/lib/games/catalog";
import { getUserIdFromRequest } from "@/lib/server/accountService";
import { clientAddress, takeSlot } from "@/lib/server/rateLimit";
import { RoomError } from "@/lib/server/roomError";
import { createRoom, parsePlayerCredentials } from "@/lib/server/roomService";
import { handleRoute, readJsonBody } from "@/lib/server/routeHelpers";

/** Rooms one network address may open in ten minutes. Generous, because a school or home shares one address. */
const MAX_ROOMS = 30;
const ROOMS_WINDOW_MS = 10 * 60 * 1000;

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
    if (!takeSlot(`room:${clientAddress(request)}`, MAX_ROOMS, ROOMS_WINDOW_MS)) {
      throw new RoomError("Too many new rooms. Wait a few minutes, then try again.", 429);
    }
    const room = await createRoom(gameType, player, await getUserIdFromRequest(request));
    return { room };
  });
}
