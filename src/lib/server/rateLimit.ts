/**
 * Slows down anyone opening rooms in a loop. Counted in this server's memory, so it needs no
 * database: each running server counts on its own, and the count starts again after a deploy.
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
