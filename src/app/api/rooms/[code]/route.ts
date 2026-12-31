import { clientAddress, takeSlot } from "@/lib/server/rateLimit";
import { RoomError } from "@/lib/server/roomError";
import { getPublicRoom } from "@/lib/server/roomService";
import { handleRoute } from "@/lib/server/routeHelpers";

/** Room loads one network address may make per minute. Every live update triggers one, so it is generous. */
const MAX_LOADS = 600;
const LOADS_WINDOW_MS = 60 * 1000;

/** GET /api/rooms/:code - the room as players see it. Returns { room }. */
export async function GET(request: Request, context: RouteContext<"/api/rooms/[code]">) {
  return handleRoute(async () => {
    const { code } = await context.params;
    if (!takeSlot(`room-load:${clientAddress(request)}`, MAX_LOADS, LOADS_WINDOW_MS)) {
      throw new RoomError("Too many requests. Wait a moment, then try again.", 429);
    }
    return { room: await getPublicRoom(code) };
  });
}
