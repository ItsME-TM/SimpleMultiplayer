"use client";

import type { NotificationSettings } from "@/lib/push/shared";
import { getAccessToken } from "./auth";

/** Browser side of phone push notifications (service worker: public/sw.js). */

/** Why notifications can't be turned on here, or "ok". */
export type PushSupport = "ok" | "not-configured" | "install-first" | "unsupported" | "dev";

export interface PushStatus {
  /** False until the site's VAPID keys are set. */
  configured: boolean;
  settings: NotificationSettings;
  /** Notifications are on for this device. */
  subscribed: boolean;
}

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
/** `serviceWorker.ready` never settles if the worker failed to register: give up after this long. */
const WORKER_READY_TIMEOUT_MS = 5000;
const FALLBACK_ERROR = "Something went wrong. Please try again.";

function isIos(): boolean {
  // iPadOS reports itself as a Mac, but a Mac has no touch screen.
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

function isInstalledApp(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function pushSupport(): PushSupport {
  if (process.env.NODE_ENV !== "production") {
    return "dev"; // the service worker only runs in production builds
  }
  if (!VAPID_PUBLIC_KEY) {
    return "not-configured";
  }
  // iPhone and iPad only allow web push for apps opened from the Home Screen.
  if (isIos() && !isInstalledApp()) {
    return "install-first";
  }
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return "unsupported";
  }
  return "ok";
}

/** True when the phone itself has notifications for this site blocked. */
export function isPermissionBlocked(): boolean {
  return "Notification" in window && Notification.permission === "denied";
}

async function workerRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) {
    return null;
  }
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), WORKER_READY_TIMEOUT_MS));
  return Promise.race([navigator.serviceWorker.ready, timeout]);
}

async function currentSubscription(): Promise<PushSubscription | null> {
  if (!("PushManager" in window)) {
    return null;
  }
  const registration = await workerRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

async function pushRequest<T>(method: "GET" | "POST" | "PATCH", path: string, body?: unknown, token?: string | null): Promise<T> {
  const accessToken = token ?? (await getAccessToken());
  if (!accessToken) {
    throw new Error("Please sign in first.");
  }
  const response = await fetch(path, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data: (T & { error?: string }) | null = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new Error(data?.error ?? FALLBACK_ERROR);
  }
  return data;
}

export async function loadPushStatus(): Promise<PushStatus> {
  const subscription = pushSupport() === "ok" ? await currentSubscription() : null;
  const query = subscription ? `?endpoint=${encodeURIComponent(subscription.endpoint)}` : "";
  return pushRequest<PushStatus>("GET", `/api/push${query}`);
}

/** Asks the phone for permission (it shows its own pop-up) and turns notifications on for this device. */
export async function turnOnThisDevice(): Promise<void> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("Notifications are blocked. Allow them for this app in your phone's settings, then try again.");
  }
  const registration = await workerRegistration();
  if (!registration) {
    throw new Error("The app's background helper isn't running. Close and reopen the app, then try again.");
  }
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToBytes(VAPID_PUBLIC_KEY),
    }));
  await pushRequest("POST", "/api/push", { subscription: subscription.toJSON() });
}

/**
 * Turns notifications off for this device. Pass the access token when signing out, since the
 * session is about to end.
 */
export async function turnOffThisDevice(accessToken?: string | null): Promise<void> {
  const subscription = await currentSubscription();
  if (!subscription) {
    return;
  }
  try {
    await pushRequest("POST", "/api/push", { unsubscribe: subscription.endpoint }, accessToken);
  } finally {
    await subscription.unsubscribe().catch(() => false);
  }
}

export async function saveNotificationSettings(change: Partial<NotificationSettings>): Promise<NotificationSettings> {
  return (await pushRequest<{ settings: NotificationSettings }>("PATCH", "/api/push", change)).settings;
}

/** VAPID keys are URL-safe base64; the browser wants raw bytes. */
function urlBase64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let index = 0; index < raw.length; index++) {
    bytes[index] = raw.charCodeAt(index);
  }
  return bytes;
}
