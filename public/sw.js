/*
 * Service worker for the installable app.
 *
 * It only steps in for page loads (navigations) on this site: it tries the network first and,
 * if the phone is offline, shows /offline.html. Every other request (API routes, Supabase auth,
 * realtime rooms, scripts, images) is left alone, so live games always talk to the server directly.
 */
const CACHE = "sm-offline-v1";
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll([OFFLINE_URL, "/icons/icon-192.png"]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.mode !== "navigate" || new URL(request.url).origin !== self.location.origin) {
    return; // not ours: the browser handles it as if there were no service worker
  }
  event.respondWith(
    fetch(request).catch(() => caches.match(OFFLINE_URL).then((cached) => cached || Response.error())),
  );
});
