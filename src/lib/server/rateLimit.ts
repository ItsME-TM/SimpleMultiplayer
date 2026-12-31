import { RoomError } from "./roomError";

/**
 * Slows down anyone sending requests in a loop. Counted in this server's memory, so it needs no
 * database: each running server counts on its own, and the count starts again after a deploy.
 * That makes it a speed bump, not a wall, which is enough to stop a script hammering one room.
 */
const MAX_KEYS = 5000;
const hits = new Map<string, number[]>();

/** Counts one request for `key` and says whether it is within `max` per `windowMs`. */
export function takeSlot(key: string, max: number, windowMs: number, now: number = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);
  const allowed = recent.length < max;
  if (allowed) {
    recent.push(now);
  }
  // Put back at the end, so the keys unused for longest are the first to go.
  hits.delete(key);
  hits.set(key, recent);
  if (hits.size > MAX_KEYS) {
    hits.delete(hits.keys().next().value as string);
  }
  return allowed;
}

/** The visitor's network address as Vercel reports it. */
export function clientAddress(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (forwarded || request.headers.get("x-real-ip") || "unknown").slice(0, 64);
}

/** Requests one network address may make per minute to each room action. Generous, because a school or home shares one address. */
const ROOM_ACTION_LIMITS: Record<string, number> = {
  move: 300,
  emote: 60,
  join: 60,
  invite: 30,
};
const DEFAULT_ROOM_ACTION_LIMIT = 60;
const ROOM_ACTION_WINDOW_MS = 60 * 1000;

/** Refuses with 429 when this address has used up its slots for `action` this minute. */
export function requireRoomActionSlot(request: Request, action: string): void {
  const max = ROOM_ACTION_LIMITS[action] ?? DEFAULT_ROOM_ACTION_LIMIT;
  if (!takeSlot(`${action}:${clientAddress(request)}`, max, ROOM_ACTION_WINDOW_MS)) {
    throw new RoomError("Too many requests. Wait a moment, then try again.", 429);
  }
}
