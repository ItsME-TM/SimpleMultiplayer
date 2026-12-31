import { getPrivateView, parsePlayerCredentials } from "@/lib/server/roomService";
import { handleRoute, readJsonBody } from "@/lib/server/routeHelpers";
import { requireRoomActionSlot } from "@/lib/server/rateLimit";

/** POST /api/rooms/:code/private - the caller's own secret view (e.g. their ships). Body: { player } */
export async function POST(request: Request, context: RouteContext<"/api/rooms/[code]/private">) {
  return handleRoute(async () => {
    const { code } = await context.params;
    requireRoomActionSlot(request, "private");
    const body = await readJsonBody(request);
    const player = parsePlayerCredentials(body.player);

    const view = await getPrivateView(code, player);
    return { view };
  });
}
