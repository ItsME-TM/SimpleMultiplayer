import { claimDailyReward, requireUserId } from "@/lib/server/accountService";
import { handleRoute } from "@/lib/server/routeHelpers";

/** POST /api/daily - take today's login reward. Needs a Bearer token. The server decides the coins. */
export async function POST(request: Request) {
  return handleRoute(async () => {
    const userId = await requireUserId(request);
    return claimDailyReward(userId);
  });
}
