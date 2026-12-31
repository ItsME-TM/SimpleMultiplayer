import { parsePlayerCredentials, sendEmote } from "@/lib/server/roomService";
import { handleRoute, readJsonBody } from "@/lib/server/routeHelpers";
import { requireRoomActionSlot } from "@/lib/server/rateLimit";

/** POST /api/rooms/:code/emote - send an emote to the room. Body: { player, emoteId } */
export async function POST(request: Request, context: RouteContext<"/api/rooms/[code]/emote">) {
  return handleRoute(async () => {
    const { code } = await context.params;
    requireRoomActionSlot(request, "emote");
    const body = await readJsonBody(request);
    const player = parsePlayerCredentials(body.player);

    await sendEmote(code, player, body.emoteId);
    return { ok: true };
  });
}
