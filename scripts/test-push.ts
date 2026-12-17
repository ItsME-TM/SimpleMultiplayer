/**
 * Checks for phone push notifications. Run with: npm run test:push
 *
 * 1. Which subscriptions and settings the server accepts, and the text each notification gets.
 * 2. A real encrypted push: web-push encrypts it with VAPID keys made here, and it is decrypted
 *    again with a fake phone's keys, the way a phone does.
 * 3. The service worker (public/sw.js): what a push shows, and where tapping it goes.
 */
import assert from "node:assert/strict";
import { createECDH, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import vm from "node:vm";
import {
  chatPayload,
  friendAcceptedPayload,
  friendRequestPayload,
  invitePayload,
  isAllowedPushEndpoint,
  parsePushSubscription,
  parseSettingsChange,
} from "../src/lib/push/shared.ts";

const require = createRequire(import.meta.url);
const webpush = require("web-push");
const ece = require("http_ece");

const base64url = (bytes: Buffer) => bytes.toString("base64url");

function fakePhone() {
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  const auth = randomBytes(16);
  return { ecdh, auth, keys: { p256dh: base64url(ecdh.getPublicKey()), auth: base64url(auth) } };
}

test("only real push services are accepted", () => {
  assert.ok(isAllowedPushEndpoint("https://web.push.apple.com/QGuQyavXutnMaz"));
  assert.ok(isAllowedPushEndpoint("https://fcm.googleapis.com/fcm/send/abc:def"));
  assert.ok(isAllowedPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/abc"));
  assert.ok(isAllowedPushEndpoint("https://wns2-db5p.notify.windows.com/w/?token=abc"));
  assert.ok(!isAllowedPushEndpoint("http://fcm.googleapis.com/fcm/send/abc"), "plain http");
  assert.ok(!isAllowedPushEndpoint("https://localhost/push"), "own machine");
  assert.ok(!isAllowedPushEndpoint("https://169.254.169.254/latest"), "cloud metadata");
  assert.ok(!isAllowedPushEndpoint("https://evilpush.apple.com.example.com/x"), "look-alike host");
  assert.ok(!isAllowedPushEndpoint("https://fcm.googleapis.com:8443/x"), "odd port");
  assert.ok(!isAllowedPushEndpoint("https://user:pass@fcm.googleapis.com/x"), "password in address");
  assert.ok(!isAllowedPushEndpoint("not a url"));
});

test("subscriptions are checked before saving", () => {
  const phone = fakePhone();
  const good = { endpoint: "https://web.push.apple.com/abc", keys: phone.keys };
  assert.deepEqual(parsePushSubscription(good), good);
  assert.equal(parsePushSubscription({ ...good, endpoint: "https://example.com/x" }), null);
  assert.equal(parsePushSubscription({ ...good, keys: { p256dh: "short", auth: phone.keys.auth } }), null);
  assert.equal(parsePushSubscription({ ...good, keys: { p256dh: phone.keys.p256dh, auth: "a b c d e f g h" } }), null);
  assert.equal(parsePushSubscription({ endpoint: good.endpoint }), null);
  assert.equal(parsePushSubscription("nope"), null);
});

test("settings changes keep only known switches", () => {
  assert.deepEqual(parseSettingsChange({ messages: false }), { messages: false });
  assert.deepEqual(parseSettingsChange({ invites: true, friends: false, coins: 999 }), { invites: true, friends: false });
  assert.equal(parseSettingsChange({ invites: "no" }), null);
  assert.equal(parseSettingsChange({}), null);
});

test("notification text and links", () => {
  assert.deepEqual(invitePayload("Sam", "AB2CD3", "Chess"), {
    title: "Sam invited you to play",
    body: "Chess. Tap to join the room.",
    url: "/room/AB2CD3",
    tag: "invite-AB2CD3",
  });
  assert.equal(invitePayload("", "AB2CD3", null).title, "A friend invited you to play");
  assert.equal(invitePayload("Sam", "AB2CD3", null).body, "Tap to join the room.");

  const id = "0f8fad5b-d9cb-469f-a165-70867728950e";
  const chat = chatPayload("Sam", id, `  hi\n\nthere ${"x".repeat(300)}`);
  assert.equal(chat.title, "Sam");
  assert.ok(chat.body.startsWith("hi there "));
  assert.ok(chat.body.length <= 120 && chat.body.endsWith("…"));
  assert.equal(chat.url, `/friends?chat=${id}`);
  assert.equal(chat.tag, `chat-${id}`);

  assert.equal(friendRequestPayload(null).body, "A friend wants to be friends.");
  assert.equal(friendRequestPayload("Sam").body, "Sam wants to be friends.");
  assert.equal(friendAcceptedPayload("Sam").body, "You and Sam are friends now. Invite them to a game!");
});

test("a push is encrypted so only the phone can read it", () => {
  const vapid = webpush.generateVAPIDKeys();
  const phone = fakePhone();
  const payload = invitePayload("Sam", "AB2CD3", "Chess");
  const details = webpush.generateRequestDetails(
    { endpoint: "https://web.push.apple.com/test", keys: phone.keys },
    JSON.stringify(payload),
    {
      TTL: 600,
      urgency: "high",
      vapidDetails: { subject: "https://example.com", publicKey: vapid.publicKey, privateKey: vapid.privateKey },
    },
  );
  assert.equal(details.method, "POST");
  assert.equal(details.headers.TTL, 600);
  assert.equal(details.headers.Urgency, "high");
  assert.equal(details.headers["Content-Encoding"], "aes128gcm");
  assert.match(details.headers.Authorization, new RegExp(`^vapid t=.+, k=${vapid.publicKey}$`));

  const plain = ece.decrypt(details.body, { version: "aes128gcm", privateKey: phone.ecdh, authSecret: phone.keys.auth });
  assert.deepEqual(JSON.parse(plain.toString("utf8")), payload);
});

/** Runs public/sw.js in a sandbox with a fake browser around it. */
function loadServiceWorker() {
  const handlers: Record<string, (event: unknown) => void> = {};
  const shown: { title: string; options: Record<string, unknown> }[] = [];
  const opened: string[] = [];
  const self = {
    location: new URL("https://games.example.com/"),
    addEventListener: (type: string, handler: (event: unknown) => void) => {
      handlers[type] = handler;
    },
    registration: {
      showNotification: async (title: string, options: Record<string, unknown>) => {
        shown.push({ title, options });
      },
    },
    clients: {
      matchAll: async () => [],
      openWindow: async (url: string) => {
        opened.push(url);
      },
      claim: async () => undefined,
    },
    skipWaiting: async () => undefined,
  };
  vm.runInNewContext(readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"), {
    self,
    caches: {},
    fetch: () => Promise.reject(new Error("offline")),
    URL,
    Promise,
    setTimeout,
  });
  return { handlers, shown, opened };
}

async function fire(handler: (event: unknown) => void, event: Record<string, unknown>) {
  let work: Promise<unknown> = Promise.resolve();
  handler({ ...event, waitUntil: (promise: Promise<unknown>) => (work = promise) });
  await work;
}

test("the service worker shows the push and opens the right page", async () => {
  const worker = loadServiceWorker();
  const payload = chatPayload("Sam", "0f8fad5b-d9cb-469f-a165-70867728950e", "gg!");
  await fire(worker.handlers.push, { data: { json: () => payload } });
  assert.equal(worker.shown.length, 1);
  assert.equal(worker.shown[0].title, "Sam");
  assert.equal(worker.shown[0].options.body, "gg!");
  assert.equal(worker.shown[0].options.tag, payload.tag);

  let closed = false;
  await fire(worker.handlers.notificationclick, {
    notification: { data: worker.shown[0].options.data, close: () => (closed = true) },
  });
  assert.ok(closed);
  assert.deepEqual(worker.opened, [`https://games.example.com${payload.url}`]);
});

test("the service worker never opens another site", async () => {
  const worker = loadServiceWorker();
  await fire(worker.handlers.push, { data: { json: () => ({ title: "Hi", body: "x", url: "//evil.example/" }) } });
  await fire(worker.handlers.push, { data: { json: () => ({ title: "Hi", body: "x", url: "https://evil.example/" }) } });
  await fire(worker.handlers.push, { data: { json: () => { throw new Error("not json"); } } });
  assert.equal(worker.shown.length, 3);
  assert.equal(worker.shown[2].title, "Simple Multiplayer");
  for (const { options } of worker.shown) {
    await fire(worker.handlers.notificationclick, { notification: { data: options.data, close: () => undefined } });
  }
  assert.deepEqual(worker.opened, Array(3).fill("https://games.example.com/"));
});
