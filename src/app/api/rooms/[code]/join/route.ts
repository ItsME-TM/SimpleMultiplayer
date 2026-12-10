import { joinRoom, parsePlayerCredentials } from "@/lib/server/roomService";
import { handleRoute, readJsonBody } from "@/lib/server/routeHelpers";

/** POST /api/rooms/:code/join - take a seat in a room. Body: { player } */
export async function POST(request: Request, context: RouteContext<"/api/rooms/[code]/join">) {
  return handleRoute(async () => {
    const { code } = await context.params;
    const body = await readJsonBody(request);
    const player = parsePlayerCredentials(body.player);

    const room = await joinRoom(code, player);
    return { room };
  });
}
