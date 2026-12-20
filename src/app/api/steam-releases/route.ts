import { connection } from "next/server";
import { listSteamReleases } from "@/lib/server/steamReleasesService";
import { handleRoute } from "@/lib/server/routeHelpers";

/**
 * GET /api/steam-releases - games released on Steam in the last 30 days, newest first.
 * The list changes once a day, so Vercel's CDN keeps a copy for 30 minutes and every visitor shares it.
 */
export async function GET() {
  // Wait for a real request: without this the build would try to read the database ahead of time.
  await connection();
  const response = await handleRoute(async () => ({ releases: await listSteamReleases() }));
  if (response.ok) {
    response.headers.set("Cache-Control", "public, s-maxage=1800, stale-while-revalidate=3600");
  }
  return response;
}
