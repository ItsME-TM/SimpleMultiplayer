import { claimTimeoutWin, parsePlayerCredentials } from "@/lib/server/roomService";
import { handleRoute, readJsonBody } from "@/lib/server/routeHelpers";

/** POST /api/rooms/:code/claim - claim the win when the other player stopped moving. Body: { player } */
export async function POST(request: Request, context: RouteContext<"/api/rooms/[code]/claim">) {
  return handleRoute(async () => {
    const { code } = await context.params;
    const body = await readJsonBody(request);
    const player = parsePlayerCredentials(body.player);

    const room = await claimTimeoutWin(code, player);
    return { room };
  });
}
