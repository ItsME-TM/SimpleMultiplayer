/*
 * Service worker for the installable app.
 *
 * Online games always talk to the server directly: API routes, Supabase sign-in and realtime
 * rooms are never cached. What it does keep is what the offline games need to open with no
 * internet:
 *
 * - Pages (home, offline games, Word Imposter, Charades): network first, so a deploy shows at
 *   once, with the last saved copy as the fallback. A weak connection falls back after a few
 *   seconds instead of hanging. Any other page opened offline shows /offline.html.
 * - The app's built files (/_next/static, icons): saved the first time they load and served from
 *   the save after that. Their names change on every deploy, so a saved copy is never stale.
 *
 * The offline games page asks this worker (message "keep-for-offline") to save every file it has
 * loaded, including the code of each game, so nothing is missing once the phone is offline.
 */
const VERSION = "v2";
const PAGES_CACHE = `sm-pages-${VERSION}`;
const FILES_CACHE = `sm-files-${VERSION}`;
const OFFLINE_URL = "/offline.html";
/** Kept in step with OFFLINE_PAGE_PATHS in src/lib/offline/prepare.ts. */
const OFFLINE_PAGES = ["/", "/offline", "/imposter", "/charades"];
/** Built files kept at most; the oldest go first. Far above what one deploy uses. */
const MAX_FILES = 600;
/** How long a page may take on a weak connection before the saved copy is shown. */
const NETWORK_TIMEOUT_MS = 4000;

function isAppFile(url) {
  return url.origin === self.location.origin && (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/"));
}

function isOfflinePage(url) {
  return url.origin === self.location.origin && OFFLINE_PAGES.includes(url.pathname);
}

/** Saves a page and the built files its HTML points at. */
async function savePage(path) {
  const response = await fetch(path, { cache: "no-cache", credentials: "same-origin" });
  if (!response.ok || response.redirected) {
    return;
  }
  const html = await response.clone().text();
  const pages = await caches.open(PAGES_CACHE);
  await pages.put(path, response);
  const files = new Set();
  for (const match of html.matchAll(/(?:src|href)="(\/_next\/static\/[^"?#]+)/g)) {
    files.add(match[1]);
  }
  // Scripts listed inside the page's data, which load as soon as the page starts.
  for (const match of html.matchAll(/(\/_next\/static\/chunks\/[^"\\?#\s]+\.(?:js|css))/g)) {
    files.add(match[1]);
  }
  await saveFiles([...files]);
}

async function saveFiles(urls) {
  const cache = await caches.open(FILES_CACHE);
  await Promise.allSettled(
    urls.map(async (url) => {
      if (await cache.match(url, { ignoreSearch: true })) {
        return;
      }
      const response = await fetch(url, { credentials: "same-origin" });
      if (response.ok) {
        await cache.put(url, response);
      }
    }),
  );
  await trimFiles(cache);
}

async function trimFiles(cache) {
  const keys = await cache.keys();
  const extra = keys.length - MAX_FILES;
  for (let index = 0; index < extra; index++) {
    await cache.delete(keys[index]);
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const pages = await caches.open(PAGES_CACHE);
      await pages.addAll([OFFLINE_URL]);
      const files = await caches.open(FILES_CACHE);
      await files.addAll(["/icons/icon-192.png"]);
      // Best effort: a page that can't be saved now is saved the next time it is opened.
      await Promise.allSettled(OFFLINE_PAGES.map(savePage));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== PAGES_CACHE && key !== FILES_CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "keep-for-offline") {
    return;
  }
  const port = event.ports && event.ports[0];
  const urls = (Array.isArray(data.urls) ? data.urls : [])
    .map((value) => {
      try {
        return new URL(value, self.location.origin);
      } catch {
        return null;
      }
    })
    .filter((url) => url && isAppFile(url))
    .map((url) => url.href);
  const pages = (Array.isArray(data.pages) ? data.pages : []).filter((path) => OFFLINE_PAGES.includes(path));
  event.waitUntil(
    Promise.all([saveFiles(urls), Promise.allSettled(pages.map(savePage))])
      .then(() => port && port.postMessage({ ok: true }))
      .catch(() => port && port.postMessage({ ok: false })),
  );
});

/** Network first with a time limit; the saved copy (or the offline notice) when that fails. */
async function handlePage(request) {
  const url = new URL(request.url);
  const keep = isOfflinePage(url);
  const network = fetch(request).then(async (response) => {
    if (keep && response.ok && !response.redirected) {
      const cache = await caches.open(PAGES_CACHE);
      await cache.put(url.pathname, response.clone());
    }
    return response;
  });
  // The race below may stop waiting for it; a late failure is fine.
  network.catch(() => undefined);

  const saved = keep ? await caches.match(url.pathname, { cacheName: PAGES_CACHE }) : undefined;
  try {
    if (!saved) {
      return await network;
    }
    // With a saved copy to fall back on, don't wait forever on a weak connection.
    return await Promise.race([
      network,
      new Promise((_, reject) => setTimeout(() => reject(new Error("slow")), NETWORK_TIMEOUT_MS)),
    ]);
  } catch {
    if (saved) {
      return saved;
    }
    const notice = await caches.match(OFFLINE_URL, { cacheName: PAGES_CACHE });
    return notice || Response.error();
  }
}

/** Built files never change under the same name, so a saved copy is always right. */
async function handleFile(request) {
  const cache = await caches.open(FILES_CACHE);
  const saved = await cache.match(request, { ignoreSearch: true });
  if (saved) {
    return saved;
  }
  const response = await fetch(request);
  if (response.ok && response.type === "basic") {
    const copy = response.clone();
    cache.put(request, copy).then(() => trimFiles(cache)).catch(() => undefined);
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") {
    return;
  }
  const url = new URL(request.url);
  if (request.mode === "navigate" && url.origin === self.location.origin) {
    event.respondWith(handlePage(request));
    return;
  }
  if (isAppFile(url)) {
    event.respondWith(handleFile(request));
  }
  // Everything else (API, Supabase, realtime, other sites): the browser handles it as normal.
});

/*
 * Phone push notifications (sent by src/lib/server/pushService.ts): game invites, chat messages
 * and friend requests. Every push shows a notification; tapping it opens the page it is about.
 */
function safePath(value) {
  // Only pages on this site: never another address a push might carry.
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const title = typeof data.title === "string" && data.title ? data.title : "Simple Multiplayer";
  const options = {
    body: typeof data.body === "string" ? data.body : "",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    data: { url: safePath(data.url) },
  };
  if (typeof data.tag === "string" && data.tag) {
    // A newer push about the same thing (same room, same friend's chat) replaces the older one.
    options.tag = data.tag;
    options.renotify = true;
  }
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = safePath(event.notification.data && event.notification.data.url);
  const target = new URL(path, self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      const open = windows.find((client) => new URL(client.url).origin === self.location.origin);
      if (open) {
        return open.focus().then((focused) => (focused || open).navigate(target)).catch(() => self.clients.openWindow(target));
      }
      return self.clients.openWindow(target);
    }),
  );
});
