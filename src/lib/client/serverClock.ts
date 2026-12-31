/**
 * How far this phone's clock is from the server's, learned from the Date header of our own API
 * answers. Timers that compare against server times (like the claim-the-win timer) use
 * serverNow(), so a phone whose clock is a few minutes off doesn't show the button too early
 * or too late.
 */
let offsetMs = 0;

/** Notes the server's time from an API answer. The header only has whole seconds, which is plenty. */
export function noteServerTime(response: Response): void {
  const header = response.headers.get("date");
  const serverMs = header ? Date.parse(header) : Number.NaN;
  if (Number.isFinite(serverMs)) {
    offsetMs = serverMs - Date.now();
  }
}

/** The server's time now, as best this phone knows it. */
export function serverNow(): number {
  return Date.now() + offsetMs;
}
