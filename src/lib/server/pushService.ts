import "server-only";
import { after } from "next/server";
import webpush from "web-push";
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  isAllowedPushEndpoint,
  type NotificationKind,
  type NotificationSettings,
  type PushPayload,
  type PushSubscriptionJson,
} from "@/lib/push/shared";
import { RoomError } from "./roomError";
import { getSupabaseAdmin } from "./supabaseAdmin";

/** Phones and browsers one player can have notifications on at once; the oldest goes first. */
const MAX_DEVICES_PER_USER = 10;
/** Push services answer these for a device that is gone (app removed, permission taken back). */
const GONE_STATUSES = new Set([404, 410]);
/** How long a push service keeps trying to reach a phone that is off. An old invite is no use. */
const TIME_TO_LIVE_SECONDS: Record<NotificationKind, number> = {
  invites: 10 * 60,
  messages: 24 * 60 * 60,
  friends: 7 * 24 * 60 * 60,
};

interface SubscriptionRow {
  endpoint: string;
  p256dh: string;
  auth_key: string;
}

let vapidReady: boolean | null = null;

function vapidSubject(): string | null {
  const subject = process.env.VAPID_SUBJECT?.trim();
  if (subject) {
    return subject;
  }
  // Vercel sets this to the site's main address; Apple accepts an https address as the contact.
  const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  return productionHost ? `https://${productionHost}` : null;
}

/** True once the VAPID keys are set (Vercel environment variables). Without them nothing is sent. */
export function isPushConfigured(): boolean {
  if (vapidReady !== null) {
    return vapidReady;
  }
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = vapidSubject();
  if (!publicKey || !privateKey || !subject) {
    vapidReady = false;
    return false;
  }
  try {
    webpush.setVapidDetails(subject, publicKey, privateKey);
    vapidReady = true;
  } catch (error) {
    console.error("[push] VAPID keys are not valid", error);
    vapidReady = false;
  }
  return vapidReady;
}

export async function getNotificationSettings(userId: string): Promise<NotificationSettings> {
  const { data, error } = await getSupabaseAdmin()
    .from("notification_settings")
    .select("invites, messages, friends")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    throw new RoomError("Could not load your notification settings.", 500, error.message);
  }
  return data ? (data as NotificationSettings) : { ...DEFAULT_NOTIFICATION_SETTINGS };
}

export async function updateNotificationSettings(
  userId: string,
  change: Partial<NotificationSettings>,
): Promise<NotificationSettings> {
  const next = { ...(await getNotificationSettings(userId)), ...change };
  const { error } = await getSupabaseAdmin()
    .from("notification_settings")
    .upsert({ user_id: userId, ...next, updated_at: new Date().toISOString() });
  if (error) {
    throw new RoomError("Could not save your notification settings.", 500, error.message);
  }
  return next;
}

/** True when this device's subscription is saved for this player. */
export async function isDeviceSubscribed(userId: string, endpoint: string): Promise<boolean> {
  if (!isAllowedPushEndpoint(endpoint)) {
    return false;
  }
  const { data, error } = await getSupabaseAdmin()
    .from("push_subscriptions")
    .select("endpoint")
    .eq("endpoint", endpoint)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    throw new RoomError("Could not check this device.", 500, error.message);
  }
  return Boolean(data);
}

/**
 * Saves this device for the player. A device that someone else signed in on before moves to
 * whoever is signed in now, so a shared phone never gets the last person's notifications.
 */
export async function savePushSubscription(userId: string, subscription: PushSubscriptionJson): Promise<void> {
  const supabase = getSupabaseAdmin();
  const now = new Date().toISOString();
  const { error } = await supabase.from("push_subscriptions").upsert({
    endpoint: subscription.endpoint,
    user_id: userId,
    p256dh: subscription.keys.p256dh,
    auth_key: subscription.keys.auth,
    updated_at: now,
  });
  if (error) {
    throw new RoomError("Could not turn on notifications.", 500, error.message);
  }

  // Keep the newest few devices; very old ones are almost always phones that were replaced.
  const { data: extra, error: listError } = await supabase
    .from("push_subscriptions")
    .select("endpoint")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .range(MAX_DEVICES_PER_USER, MAX_DEVICES_PER_USER + 50);
  if (!listError && extra && extra.length > 0) {
    await supabase
      .from("push_subscriptions")
      .delete()
      .in(
        "endpoint",
        extra.map((row) => row.endpoint as string),
      );
  }
}

export async function removePushSubscription(userId: string, endpoint: string): Promise<void> {
  const { error } = await getSupabaseAdmin()
    .from("push_subscriptions")
    .delete()
    .eq("endpoint", endpoint)
    .eq("user_id", userId);
  if (error) {
    throw new RoomError("Could not turn off notifications.", 500, error.message);
  }
}

/** Sends one push to every device of the player that wants this kind. Never throws. */
async function sendToUser(
  userId: string,
  kind: NotificationKind,
  buildPayload: () => PushPayload | Promise<PushPayload>,
): Promise<void> {
  if (!isPushConfigured()) {
    return;
  }
  try {
    const supabase = getSupabaseAdmin();
    const [settings, { data: rows, error }] = await Promise.all([
      getNotificationSettings(userId),
      supabase.from("push_subscriptions").select("endpoint, p256dh, auth_key").eq("user_id", userId),
    ]);
    if (error) {
      console.error("[push] Could not load devices", error.message);
      return;
    }
    if (!settings[kind] || !rows || rows.length === 0) {
      return;
    }

    const body = JSON.stringify(await buildPayload());
    const gone: string[] = [];
    await Promise.all(
      (rows as SubscriptionRow[]).map(async (row) => {
        if (!isAllowedPushEndpoint(row.endpoint)) {
          gone.push(row.endpoint);
          return;
        }
        try {
          await webpush.sendNotification(
            { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth_key } },
            body,
            { TTL: TIME_TO_LIVE_SECONDS[kind], urgency: kind === "friends" ? "normal" : "high", timeout: 10_000 },
          );
        } catch (sendError) {
          const status = (sendError as { statusCode?: number }).statusCode ?? 0;
          if (GONE_STATUSES.has(status)) {
            gone.push(row.endpoint);
          } else {
            console.error(`[push] Send failed (${status || "no answer"})`);
          }
        }
      }),
    );
    if (gone.length > 0) {
      await supabase.from("push_subscriptions").delete().in("endpoint", gone);
    }
  } catch (error) {
    console.error("[push] Unexpected error", error);
  }
}

/**
 * Sends the push after the response has gone back, so the player who did the thing
 * (sent the invite, the message) never waits on push services. `buildPayload` runs only when
 * the player has a device that wants this kind, so lookups for the text cost nothing otherwise.
 */
export function queuePush(
  userId: string,
  kind: NotificationKind,
  buildPayload: () => PushPayload | Promise<PushPayload>,
): void {
  if (!isPushConfigured()) {
    return;
  }
  after(() => sendToUser(userId, kind, buildPayload));
}

/** The name a player goes by, for a notification about them. */
export async function displayNameOf(userId: string): Promise<string | null> {
  const { data } = await getSupabaseAdmin().from("profiles").select("display_name").eq("id", userId).maybeSingle();
  return (data?.display_name as string | null | undefined) ?? null;
}
