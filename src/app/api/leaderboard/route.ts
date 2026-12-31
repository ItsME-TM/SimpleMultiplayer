import { isGameType } from "@/lib/games/catalog";
import { getUserIdFromRequest } from "@/lib/server/accountService";
import { getLeaderboard } from "@/lib/server/leaderboardService";
import { RoomError } from "@/lib/server/roomError";
import { handleRoute } from "@/lib/server/routeHelpers";

/**
 * GET /api/leaderboard?game=chess - top players for one game by rating.
 * Without `game` (or game=all): top players across every game by wins.
 * An optional Bearer token adds the viewer's own rank.
 */
export async function GET(request: Request) {
  // Read the URL outside handleRoute: during the build this throws Next's "render at request time"
  // signal, which handleRoute would otherwise catch and turn into a 500.
  const game = new URL(request.url).searchParams.get("game");
  return handleRoute(async () => {
    const gameType = game === null || game === "all" ? null : game;
    if (gameType !== null && !isGameType(gameType)) {
      throw new RoomError("Unknown game.", 400);
    }
    // The board shows to everyone; an expired sign-in just means "your rank" is left out.
    const userId = await getUserIdFromRequest(request).catch(() => null);
    return { leaderboard: await getLeaderboard(gameType, userId) };
  });
}
