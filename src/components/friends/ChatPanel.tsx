"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { AvatarBadge } from "@/components/account/AvatarBadge";
import { PlayerName } from "@/components/account/PlayerName";
import { Button } from "@/components/ui/Button";
import { TextInput } from "@/components/ui/TextInput";
import { CHAT_MESSAGE_MAX_LENGTH, chatMessageOf, type ChatMessage, type FriendMessageRow } from "@/lib/chat/types";
import { fetchChat, markChatRead, sendChatMessage } from "@/lib/client/socialApi";
import { loadSupabaseBrowser } from "@/lib/client/supabaseBrowser";
import type { PublicPlayer } from "@/lib/store/account";

interface ChatPanelProps {
  myUserId: string;
  friend: PublicPlayer;
  onBack: () => void;
  /** Starts a game room with this friend and invites them. */
  onInvite: () => void;
  isInviting: boolean;
}

/** A message on screen. Ones I just sent show at once as "sending" until the server saves them. */
interface ShownMessage extends ChatMessage {
  /** Set only on my messages the server hasn't confirmed yet. */
  localId?: string;
  status?: "sending" | "failed";
}

let nextLocalId = 0;

/**
 * Adds saved messages by id, keeping them in time order without duplicates, with unsaved ones last.
 * A saved message of mine also replaces the oldest "sending" copy with the same text, which covers
 * Realtime delivering it before the send request itself answers.
 */
function mergeMessages(current: ShownMessage[], incoming: ChatMessage[]): ShownMessage[] {
  const byId = new Map<number, ShownMessage>();
  let pending: ShownMessage[] = [];
  for (const message of current) {
    if (message.localId) {
      pending.push(message);
    } else {
      byId.set(message.id, message);
    }
  }
  for (const message of incoming) {
    if (message.fromMe && !byId.has(message.id)) {
      const index = pending.findIndex((other) => other.status === "sending" && other.body === message.body);
      if (index !== -1) {
        pending = pending.filter((_, otherIndex) => otherIndex !== index);
      }
    }
    byId.set(message.id, message);
  }
  return [...[...byId.values()].sort((a, b) => a.id - b.id), ...pending];
}

/** Drops one unsaved message, then adds the saved copy (if any). */
function settleMessage(current: ShownMessage[], localId: string, saved: ChatMessage | null): ShownMessage[] {
  const rest = current.filter((message) => message.localId !== localId);
  return saved ? mergeMessages(rest, [saved]) : rest;
}

function timeLabel(createdAt: string): string {
  return new Date(createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/**
 * Private chat with one friend. New messages arrive live: Realtime only delivers rows this
 * player may read (RLS), and this panel keeps the ones between the two of them.
 */
export function ChatPanel({ myUserId, friend, onBack, onInvite, isInviting }: ChatPanelProps) {
  const [messages, setMessages] = useState<ShownMessage[] | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const listEndRef = useRef<HTMLDivElement>(null);
  const friendId = friend.id;

  useEffect(() => {
    let isActive = true;
    let supabase: SupabaseClient | null = null;
    let channel: RealtimeChannel | null = null;

    function onRow(row: FriendMessageRow) {
      const isThisChat =
        (row.sender_id === friendId && row.recipient_id === myUserId) ||
        (row.sender_id === myUserId && row.recipient_id === friendId);
      if (!isActive || !isThisChat) {
        return;
      }
      setMessages((current) => mergeMessages(current ?? [], [chatMessageOf(row, myUserId)]));
      if (row.sender_id === friendId) {
        void markChatRead(friendId).catch(() => {
          // Only the unread count is affected; it clears next time the chat opens.
        });
      }
    }

    function loadHistory() {
      fetchChat(friendId)
        .then((history) => {
          if (isActive) {
            setError(null);
            setMessages((current) => mergeMessages(current ?? [], history));
          }
        })
        .catch((loadError: unknown) => {
          if (isActive) {
            setError(loadError instanceof Error ? loadError.message : "Could not load the chat.");
            setMessages((current) => current ?? []);
          }
        });
    }

    // Messages that arrived while the phone was locked (or before the live feed was connected)
    // never come through the live feed, so load the history again at those moments.
    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        loadHistory();
      }
    }

    loadHistory();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    loadSupabaseBrowser()
      .then(async (client) => {
        // Close the last visit's channel if it is still closing, or this one would attach to it.
        const topic = `chat-${myUserId}-${friendId}`;
        await Promise.all(
          client
            .getChannels()
            .filter((existing) => existing.topic === `realtime:${topic}`)
            .map((existing) => client.removeChannel(existing)),
        );
        if (!isActive) {
          return;
        }
        supabase = client;
        channel = client
          .channel(topic)
          .on(
            "postgres_changes",
            { event: "INSERT", schema: "public", table: "friend_messages", filter: `recipient_id=eq.${myUserId}` },
            (payload) => onRow(payload.new as FriendMessageRow),
          )
          .on(
            "postgres_changes",
            { event: "INSERT", schema: "public", table: "friend_messages", filter: `sender_id=eq.${myUserId}` },
            (payload) => onRow(payload.new as FriendMessageRow),
          )
          .subscribe((status) => {
            // After (re)connecting, catch up on anything sent while the feed was down.
            if (status === "SUBSCRIBED") {
              loadHistory();
            }
          });
      })
      .catch(() => {
        // Without Realtime the chat still works; new messages show when it is reopened.
      });

    return () => {
      isActive = false;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (supabase && channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [friendId, myUserId]);

  const messageCount = messages?.length ?? 0;
  useEffect(() => {
    listEndRef.current?.scrollIntoView({ block: "end" });
  }, [messageCount]);

  /** Sends in the background: the message shows straight away and the box is ready for the next one. */
  function send(body: string, retryOf?: string) {
    const localId = retryOf ?? `local-${nextLocalId++}`;
    const shown: ShownMessage = {
      id: -1,
      localId,
      status: "sending",
      fromMe: true,
      body,
      createdAt: new Date().toISOString(),
    };
    setError(null);
    setMessages((current) => [...(current ?? []).filter((message) => message.localId !== localId), shown]);

    sendChatMessage(friendId, body)
      .then((saved) => setMessages((current) => settleMessage(current ?? [], localId, saved)))
      .catch((sendError: unknown) => {
        setError(sendError instanceof Error ? sendError.message : "Could not send the message.");
        setMessages((current) =>
          (current ?? []).map((message) => (message.localId === localId ? { ...message, status: "failed" } : message)),
        );
      });
  }

  function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (body.length === 0) {
      return;
    }
    setDraft("");
    send(body);
  }

  return (
    <section className="flex flex-col gap-3" aria-label={`Chat with ${friend.name}`}>
      <div className="flex items-center gap-2">
        <button type="button" onClick={onBack} className="rounded-lg px-2 py-1.5 text-sm font-semibold text-muted hover:bg-surface-raised hover:text-ink">
          ← Friends
        </button>
        <AvatarBadge avatarId={friend.avatar} frameId={friend.frame} size="sm" />
        <PlayerName name={friend.name} look={friend} className="min-w-0 flex-1 truncate font-semibold" />
        <Button className="shrink-0 px-3 py-1.5 text-xs" disabled={isInviting} onClick={onInvite}>
          {isInviting ? "Starting…" : "🎮 Play"}
        </Button>
      </div>

      <div className="flex h-[55vh] min-h-64 flex-col gap-1.5 overflow-y-auto rounded-2xl border border-line bg-page/60 p-3" aria-live="polite">
        {messages === null && <p className="m-auto animate-pulse text-sm text-muted">Loading messages…</p>}
        {messages?.length === 0 && !error && (
          <p className="m-auto text-center text-sm text-muted">No messages yet. Say hi to {friend.name}!</p>
        )}
        {messages?.map((message) => (
          <div key={message.localId ?? message.id} className={`flex flex-col ${message.fromMe ? "items-end" : "items-start"}`}>
            <p
              className={
                "max-w-[80%] rounded-2xl px-3 py-2 text-sm break-words whitespace-pre-wrap " +
                (message.fromMe ? "rounded-br-sm bg-accent text-on-accent" : "rounded-bl-sm bg-surface-raised text-ink") +
                (message.status === "sending" ? " opacity-70" : "") +
                (message.status === "failed" ? " opacity-50" : "")
              }
            >
              {message.body}
            </p>
            {message.status === "failed" ? (
              <button
                type="button"
                className="min-h-9 px-2 py-1.5 text-xs font-semibold text-danger underline"
                onClick={() => message.localId && send(message.body, message.localId)}
              >
                Not sent. Tap to try again
              </button>
            ) : (
              <span className="px-1 text-[10px] text-muted">
                {message.status === "sending" ? "Sending…" : timeLabel(message.createdAt)}
              </span>
            )}
          </div>
        ))}
        <div ref={listEndRef} />
      </div>

      {error && (
        <p role="alert" className="text-center text-sm text-danger">
          {error}
        </p>
      )}

      <form onSubmit={handleSend} className="flex gap-2">
        <TextInput
          aria-label={`Message ${friend.name}`}
          placeholder={`Message ${friend.name}`}
          maxLength={CHAT_MESSAGE_MAX_LENGTH}
          autoComplete="off"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        {/* Keeps the keyboard open on phones, so the next message can be typed straight away. */}
        <Button type="submit" className="shrink-0" disabled={draft.trim().length === 0} onPointerDown={(event) => event.preventDefault()}>
          Send
        </Button>
      </form>
    </section>
  );
}
