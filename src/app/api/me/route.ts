import { equipAvatar, equipCosmetic, getAccount, requireUserId, setDisplayName } from "@/lib/server/accountService";
import { handleRoute, readJsonBody } from "@/lib/server/routeHelpers";

/** GET /api/me - the signed-in player's coins, avatar and owned items. Needs a Bearer token. */
export async function GET(request: Request) {
  return handleRoute(async () => {
    const userId = await requireUserId(request);
    return { account: await getAccount(userId) };
  });
}

/**
 * PATCH /api/me - wear something the player owns.
 * Body: { avatar } for a character, or { slot: "frame" | "nameFx" | "badge", itemId } (itemId null takes it off),
 * or { displayName } to change the name shown on leaderboards and to friends.
 */
export async function PATCH(request: Request) {
  return handleRoute(async () => {
    const userId = await requireUserId(request);
    const body = await readJsonBody(request);
    if ("displayName" in body) {
      return { account: await setDisplayName(userId, body.displayName) };
    }
    if ("slot" in body) {
      return { account: await equipCosmetic(userId, body.slot, body.itemId ?? null) };
    }
    return { account: await equipAvatar(userId, body.avatar) };
  });
}
