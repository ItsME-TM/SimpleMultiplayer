import { equipAvatar, getAccount, requireUserId } from "@/lib/server/accountService";
import { handleRoute, readJsonBody } from "@/lib/server/routeHelpers";

/** GET /api/me - the signed-in player's coins, avatar and owned items. Needs a Bearer token. */
export async function GET(request: Request) {
  return handleRoute(async () => {
    const userId = await requireUserId(request);
    return { account: await getAccount(userId) };
  });
}

/** PATCH /api/me - wear an avatar the player owns. Body: { avatar } */
export async function PATCH(request: Request) {
  return handleRoute(async () => {
    const userId = await requireUserId(request);
    const body = await readJsonBody(request);
    return { account: await equipAvatar(userId, body.avatar) };
  });
}
