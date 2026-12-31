"use client";

import { useEffect, useState } from "react";
import {
  isPermissionBlocked,
  loadPushStatus,
  pushSupport,
  saveNotificationSettings,
  turnOffThisDevice,
  turnOnThisDevice,
  type PushStatus,
  type PushSupport,
} from "@/lib/client/push";
import { NOTIFICATION_KINDS, type NotificationKind } from "@/lib/push/shared";

const KIND_LABELS: Record<NotificationKind, { title: string; hint: string }> = {
  invites: { title: "Game invites", hint: "A friend invites you into a room" },
  messages: { title: "Chat messages", hint: "A friend sends you a message" },
  friends: { title: "Friend requests", hint: "Someone asks to be friends, or says yes" },
};

const SUPPORT_NOTES: Record<Exclude<PushSupport, "ok">, string> = {
  "install-first":
    "On iPhone, notifications only work in the installed app. Tap Share, then Add to Home Screen, and open the game from that icon.",
  unsupported: "This browser can't show notifications. Try Chrome or Safari, or the installed app.",
  "not-configured": "Notifications are coming soon.",
  dev: "Notifications only work on the live site.",
};

function Switch({
  checked,
  disabled,
  label,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:cursor-not-allowed disabled:opacity-50 ${
        checked ? "bg-accent" : "bg-line"
      }`}
    >
      <span
        aria-hidden
        className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-5" : ""
        }`}
      />
    </button>
  );
}

/** Account card: turn phone notifications on for this device, and pick which kinds to get. */
export function NotificationSettings() {
  const [support, setSupport] = useState<PushSupport | null>(null);
  const [status, setStatus] = useState<PushStatus | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);

  useEffect(() => {
    let isActive = true;
    const found = pushSupport();
    Promise.resolve().then(() => isActive && setSupport(found));
    loadPushStatus()
      .then((loaded) => isActive && setStatus(loaded))
      .catch(() => {
        // Say why the switch is greyed out instead of leaving it dead with no reason.
        if (isActive) {
          setMessage({ text: "Couldn't load your notification settings. Reload the page to try again.", isError: true });
        }
      });
    return () => {
      isActive = false;
    };
  }, []);

  async function run(work: () => Promise<PushStatus | null>, success?: string) {
    setIsBusy(true);
    setMessage(null);
    try {
      const next = await work();
      if (next) {
        setStatus(next);
      }
      if (success) {
        setMessage({ text: success, isError: false });
      }
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Something went wrong.", isError: true });
    } finally {
      setIsBusy(false);
    }
  }

  function toggleDevice(next: boolean) {
    void run(async () => {
      if (next) {
        await turnOnThisDevice();
      } else {
        await turnOffThisDevice();
      }
      return loadPushStatus();
    }, next ? "Notifications are on for this device ✓" : undefined);
  }

  function toggleKind(kind: NotificationKind, next: boolean) {
    void run(async () => {
      const settings = await saveNotificationSettings({ [kind]: next });
      return status ? { ...status, settings } : null;
    });
  }

  const canUse = support === "ok" && status?.configured === true;
  const note =
    support && support !== "ok"
      ? SUPPORT_NOTES[support]
      : status && !status.configured
        ? SUPPORT_NOTES["not-configured"]
        : null;
  const deviceOn = status?.subscribed === true;

  return (
    <div className="w-full rounded-xl bg-surface-raised p-4 text-left text-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-semibold">🔔 Notifications on this device</p>
          <p className="text-xs text-muted">Get a ping on your phone even when the game is closed.</p>
        </div>
        <Switch
          checked={deviceOn}
          disabled={!canUse || isBusy}
          label="Notifications on this device"
          onChange={toggleDevice}
        />
      </div>

      {note && <p className="mt-2 text-xs text-muted">{note}</p>}
      {canUse && !deviceOn && isPermissionBlocked() && (
        <p className="mt-2 text-xs text-warning">
          Notifications are blocked for this app. Allow them in your phone&apos;s settings, then turn this on.
        </p>
      )}

      {status && deviceOn && (
        <ul className="mt-3 flex flex-col gap-2 border-t border-line pt-3">
          {NOTIFICATION_KINDS.map((kind) => (
            <li key={kind} className="flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold">{KIND_LABELS[kind].title}</p>
                <p className="text-xs text-muted">{KIND_LABELS[kind].hint}</p>
              </div>
              <Switch
                checked={status.settings[kind]}
                disabled={isBusy}
                label={KIND_LABELS[kind].title}
                onChange={(next) => toggleKind(kind, next)}
              />
            </li>
          ))}
        </ul>
      )}

      {message && (
        <p role="status" className={`mt-2 text-xs ${message.isError ? "text-danger" : "text-success"}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}
