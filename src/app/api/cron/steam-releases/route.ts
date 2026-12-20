import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { refreshSteamReleases } from "@/lib/server/steamReleasesService";
import { handleRoute } from "@/lib/server/routeHelpers";

/** Reading two Steam pages and saving the rows takes a few seconds; this leaves room for a slow day. */
export const maxDuration = 60;

function sameSecret(given: string, expected: string): boolean {
  // Hashing first gives equal lengths, so the comparison takes the same time whatever was sent.
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

/**
 * GET /api/cron/steam-releases - the daily job. Saves Steam's newest popular releases and deletes games
 * released more than 30 days ago. Vercel Cron calls it (see vercel.json) and so can the GitHub Actions
 * workflow; both send `Authorization: Bearer <CRON_SECRET>`.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET is not set on the server." }, { status: 503 });
  }
  const header = request.headers.get("authorization") ?? "";
  const given = header.startsWith("Bearer ") ? header.slice("Bearer ".length) : "";
  if (!given || !sameSecret(given, secret)) {
    return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  }

  const response = await handleRoute(async () => {
    const result = await refreshSteamReleases();
    console.log("[steam] Daily refresh", result);
    return result;
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
