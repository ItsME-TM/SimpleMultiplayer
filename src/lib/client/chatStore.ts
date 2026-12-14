"use client";

import { useSyncExternalStore } from "react";

/**
 * Which friend's chat is open on the friends page, shared with the message pop-ups
 * so they stay quiet for the chat you're reading and can open a chat from anywhere.
 */
let openFriendId: string | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function set(next: string | null) {
  if (next !== openFriendId) {
    openFriendId = next;
    listeners.forEach((listener) => listener());
  }
}

export function openChat(friendId: string) {
  set(friendId);
}

export function closeChat() {
  set(null);
}

export function getOpenChatId(): string | null {
  return openFriendId;
}

export function useOpenChatId(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => openFriendId,
    () => null,
  );
}
