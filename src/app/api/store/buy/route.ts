import { buyItem, requireUserId } from "@/lib/server/accountService";
import { handleRoute, readJsonBody } from "@/lib/server/routeHelpers";

/** POST /api/store/buy - spend coins on an avatar or emote. Body: { itemId }. Needs a Bearer token. */
export async function POST(request: Request) {
  return handleRoute(async () => {
    const userId = await requireUserId(request);
    const body = await readJsonBody(request);
    return { account: await buyItem(userId, body.itemId) };
  });
}
