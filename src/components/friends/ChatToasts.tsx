"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { Button } from "@/components/ui/Button";
import type { FriendMessageRow } from "@/lib/chat/types";
import { getOpenChatId, openChat } from "@/lib/client/chatStore";
import { useAuth } from "@/lib/client/auth";
import { loadSupabaseBrowser } from "@/lib/client/supabaseBrowser";

/** How long a message pop-up stays before it hides by itself. */
const TOAST_MS = 8000;
const FRIENDS_PATH = "/friends";

interface MessageToast {
  id: number;
  senderId: string;
  senderName: string;
  body: string;
}

/**
 * Live pop-ups when a friend sends a chat message, on any page. Stays quiet for the chat
 * that is open on the friends page. Browsers only receive messages sent to them (RLS).
 */
export function ChatToasts() {
  const { session } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [toasts, setToasts] = useState<MessageToast[]>([]);
  const userId = session?.user.id;
  const isOnFriendsPage = pathname === FRIENDS_PATH;

  useEffect(() => {
    if (!userId) {
      return;
    }
    let isActive = true;
    let supabase: SupabaseClient | null = null;
    let channel: RealtimeChannel | null = null;
    const timers = new Set<ReturnType<typeof setTimeout>>();

    function remove(id: number) {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }

    function add(row: FriendMessageRow) {
      if (!isActive || row.recipient_id !== userId) {
        return;
      }
      if (window.location.pathname === FRIENDS_PATH && getOpenChatId() === row.sender_id) {
        return; // They're reading this chat already.
      }
      const toast = { id: row.id, senderId: row.sender_id, senderName: row.sender_name, body: row.body };
      // One pop-up per friend: the newest message replaces the last.
      setToasts((current) => [toast, ...current.filter((other) => other.senderId !== row.sender_id)].slice(0, 2));
      const timer = setTimeout(() => {
        timers.delete(timer);
        remove(toast.id);
      }, TOAST_MS);
      timers.add(timer);
    }

    loadSupabaseBrowser()
      .then((client) => {
        if (!isActive) {
          return;
        }
        supabase = client;
        channel = client
          .channel(`chat-toasts-${userId}`)
          .on(
            "postgres_changes",
            { event: "INSERT", schema: "public", table: "friend_messages", filter: `recipient_id=eq.${userId}` },
            (payload) => add(payload.new as FriendMessageRow),
          )
          .subscribe();
      })
      .catch(() => {
        // Pop-ups are a nice extra; chats still show new messages on the friends page.
      });

    return () => {
      isActive = false;
      timers.forEach((timer) => clearTimeout(timer));
      setToasts([]);
      if (supabase && channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [userId]);

  if (!session || toasts.length === 0) {
    return null;
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-50 flex flex-col items-center gap-2 px-3" aria-live="polite">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="animate-pop-in pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-2xl"
        >
          <span className="text-2xl" aria-hidden>
            💬
          </span>
          <p className="min-w-0 flex-1 text-sm">
            <span className="font-semibold">{toast.senderName}</span>
            <span className="block truncate text-muted">{toast.body}</span>
          </p>
          <Button
            className="shrink-0 px-3 py-1.5 text-xs"
            onClick={() => {
              setToasts((current) => current.filter((other) => other.senderId !== toast.senderId));
              openChat(toast.senderId);
              if (!isOnFriendsPage) {
                router.push(FRIENDS_PATH);
              }
            }}
          >
            Reply
          </Button>
          <button
            type="button"
            aria-label="Dismiss message"
            className="-my-1 -mr-1 flex size-10 shrink-0 items-center justify-center rounded-lg text-muted hover:text-ink"
            onClick={() => setToasts((current) => current.filter((other) => other.id !== toast.id))}
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
