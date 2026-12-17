import { requireProfile, requireUserId } from "@/lib/server/accountService";
import { parsePushSubscription, parseSettingsChange } from "@/lib/push/shared";
import {
  getNotificationSettings,
  isDeviceSubscribed,
  isPushConfigured,
  removePushSubscription,
  savePushSubscription,
  updateNotificationSettings,
} from "@/lib/server/pushService";
import { RoomError } from "@/lib/server/roomError";
import { handleRoute, readJsonBody } from "@/lib/server/routeHelpers";

/**
 * GET /api/push?endpoint=... - my notification settings, and whether this device is on.
 * Needs a Bearer token.
 */
export async function GET(request: Request) {
  return handleRoute(async () => {
    const userId = await requireUserId(request);
    const endpoint = new URL(request.url).searchParams.get("endpoint");
    const [settings, subscribed] = await Promise.all([
      getNotificationSettings(userId),
      endpoint ? isDeviceSubscribed(userId, endpoint) : Promise.resolve(false),
    ]);
    return { configured: isPushConfigured(), settings, subscribed };
  });
}

/**
 * POST /api/push - turn notifications on or off for this device. Needs a Bearer token.
 * Body: { subscription } to turn on, or { unsubscribe: endpoint } to turn off.
 */
export async function POST(request: Request) {
  return handleRoute(async () => {
    const userId = await requireUserId(request);
    const body = await readJsonBody(request);

    if (typeof body.unsubscribe === "string") {
      await removePushSubscription(userId, body.unsubscribe);
      return { subscribed: false };
    }

    if (!isPushConfigured()) {
      throw new RoomError("Notifications aren't set up on this site yet.", 503);
    }
    const subscription = parsePushSubscription(body.subscription);
    if (!subscription) {
      throw new RoomError("This browser can't get notifications from us.", 400);
    }
    await requireProfile(userId);
    await savePushSubscription(userId, subscription);
    return { subscribed: true };
  });
}

/** PATCH /api/push - choose which kinds of notification to get. Body: { invites?, messages?, friends? }. */
export async function PATCH(request: Request) {
  return handleRoute(async () => {
    const userId = await requireUserId(request);
    const change = parseSettingsChange(await readJsonBody(request));
    if (!change) {
      throw new RoomError("Nothing to change.", 400);
    }
    await requireProfile(userId);
    return { settings: await updateNotificationSettings(userId, change) };
  });
}
