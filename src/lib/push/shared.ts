/**
 * Phone push notifications: the parts both the browser and the server use.
 * No imports, so the small test in scripts/test-push.ts can load it directly.
 */

/** The kinds of push a player can switch on or off, on every device at once. */
export interface NotificationSettings {
  /** A friend invites you into a game room. */
  invites: boolean;
  /** A friend sends you a chat message. */
  messages: boolean;
  /** Someone asks to be friends, or says yes to your request. */
  friends: boolean;
}

export type NotificationKind = keyof NotificationSettings;

export const NOTIFICATION_KINDS: NotificationKind[] = ["invites", "messages", "friends"];

/** Everything is on until a player turns something off. */
export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = { invites: true, messages: true, friends: true };

/** What the service worker shows. `tag` makes a newer push replace an older one with the same tag. */
export interface PushPayload {
  title: string;
  body: string;
  /** Page to open when the notification is tapped. Always a path on this site. */
  url: string;
  tag: string;
}

/** A browser's push subscription, as PushSubscription.toJSON() gives it. */
export interface PushSubscriptionJson {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

/**
 * Push services that browsers use. The server only ever sends to these, so a made-up
 * "subscription" can't make it call any other address.
 */
const PUSH_SERVICE_HOSTS = [
  "fcm.googleapis.com", // Chrome, Android, Edge on Android
  "updates.push.services.mozilla.com", // Firefox
  "push.services.mozilla.com",
];
const PUSH_SERVICE_HOST_SUFFIXES = [
  ".push.apple.com", // Safari and iPhone Home Screen apps (web.push.apple.com)
  ".notify.windows.com", // Edge on Windows
  ".push.services.mozilla.com",
];

const MAX_ENDPOINT_LENGTH = 1000;
const KEY_PATTERN = /^[A-Za-z0-9_-]+={0,2}$/;

export function isAllowedPushEndpoint(endpoint: string): boolean {
  if (endpoint.length > MAX_ENDPOINT_LENGTH) {
    return false;
  }
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) {
    return false;
  }
  const host = url.hostname.toLowerCase();
  return PUSH_SERVICE_HOSTS.includes(host) || PUSH_SERVICE_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

/** Checks a subscription sent by a browser. Returns null when it isn't one we can use. */
export function parsePushSubscription(value: unknown): PushSubscriptionJson | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const { endpoint, keys } = value as { endpoint?: unknown; keys?: unknown };
  if (typeof endpoint !== "string" || !isAllowedPushEndpoint(endpoint)) {
    return null;
  }
  if (typeof keys !== "object" || keys === null) {
    return null;
  }
  const { p256dh, auth } = keys as { p256dh?: unknown; auth?: unknown };
  if (
    typeof p256dh !== "string" ||
    typeof auth !== "string" ||
    p256dh.length < 20 ||
    p256dh.length > 200 ||
    auth.length < 8 ||
    auth.length > 100 ||
    !KEY_PATTERN.test(p256dh) ||
    !KEY_PATTERN.test(auth)
  ) {
    return null;
  }
  return { endpoint, keys: { p256dh, auth } };
}

/** Reads a settings change; only the kinds that are given change. */
export function parseSettingsChange(value: unknown): Partial<NotificationSettings> | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const change: Partial<NotificationSettings> = {};
  for (const kind of NOTIFICATION_KINDS) {
    const flag = (value as Record<string, unknown>)[kind];
    if (typeof flag === "boolean") {
      change[kind] = flag;
    }
  }
  return Object.keys(change).length > 0 ? change : null;
}

const MAX_NAME_LENGTH = 20;
const MAX_PREVIEW_LENGTH = 120;

function shorten(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
}

function nameOf(name: string | null | undefined): string {
  const clean = name ? shorten(name, MAX_NAME_LENGTH) : "";
  return clean || "A friend";
}

export function invitePayload(fromName: string, roomCode: string, gameName: string | null): PushPayload {
  return {
    title: `${nameOf(fromName)} invited you to play`,
    body: gameName ? `${gameName}. Tap to join the room.` : "Tap to join the room.",
    url: `/room/${encodeURIComponent(roomCode)}`,
    tag: `invite-${roomCode}`,
  };
}

export function chatPayload(fromName: string, fromUserId: string, message: string): PushPayload {
  return {
    title: nameOf(fromName),
    body: shorten(message, MAX_PREVIEW_LENGTH),
    url: `/friends?chat=${encodeURIComponent(fromUserId)}`,
    tag: `chat-${fromUserId}`,
  };
}

export function friendRequestPayload(fromName: string | null): PushPayload {
  return {
    title: "New friend request",
    body: `${nameOf(fromName)} wants to be friends.`,
    url: "/friends",
    tag: "friend-request",
  };
}

export function friendAcceptedPayload(name: string | null): PushPayload {
  return {
    title: "Friend request accepted",
    body: `You and ${nameOf(name)} are friends now. Invite them to a game!`,
    url: "/friends",
    tag: "friend-accepted",
  };
}
