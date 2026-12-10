import { parsePlayerCredentials, startRematch } from "@/lib/server/roomService";
import { handleRoute, readJsonBody } from "@/lib/server/routeHelpers";

/** POST /api/rooms/:code/rematch - reset a finished game. Body: { player } */
export async function POST(request: Request, context: RouteContext<"/api/rooms/[code]/rematch">) {
  return handleRoute(async () => {
    const { code } = await context.params;
    const body = await readJsonBody(request);
    const player = parsePlayerCredentials(body.player);

    const room = await startRematch(code, player);
    return { room };
  });
}
