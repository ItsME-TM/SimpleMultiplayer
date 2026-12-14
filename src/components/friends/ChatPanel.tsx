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

/** Adds messages by id, keeping the list in time order and free of duplicates. */
function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const byId = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) {
    byId.set(message.id, message);
  }
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

function timeLabel(createdAt: string): string {
  return new Date(createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/**
 * Private chat with one friend. New messages arrive live: Realtime only delivers rows this
 * player may read (RLS), and this panel keeps the ones between the two of them.
 */
export function ChatPanel({ myUserId, friend, onBack, onInvite, isInviting }: ChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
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

    fetchChat(friendId)
      .then((history) => isActive && setMessages((current) => mergeMessages(current ?? [], history)))
      .catch((loadError: unknown) => {
        if (isActive) {
          setError(loadError instanceof Error ? loadError.message : "Could not load the chat.");
          setMessages((current) => current ?? []);
        }
      });

    loadSupabaseBrowser()
      .then((client) => {
        if (!isActive) {
          return;
        }
        supabase = client;
        channel = client
          .channel(`chat-${myUserId}-${friendId}`)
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
          .subscribe();
      })
      .catch(() => {
        // Without Realtime the chat still works; new messages show when it is reopened.
      });

    return () => {
      isActive = false;
      if (supabase && channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [friendId, myUserId]);

  const messageCount = messages?.length ?? 0;
  useEffect(() => {
    listEndRef.current?.scrollIntoView({ block: "end" });
  }, [messageCount]);

  async function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (body.length === 0 || isSending) {
      return;
    }
    setIsSending(true);
    setError(null);
    try {
      const sent = await sendChatMessage(friendId, body);
      setMessages((current) => mergeMessages(current ?? [], [sent]));
      setDraft("");
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "Could not send the message.");
    } finally {
      setIsSending(false);
    }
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
          <div key={message.id} className={`flex flex-col ${message.fromMe ? "items-end" : "items-start"}`}>
            <p
              className={
                "max-w-[80%] rounded-2xl px-3 py-2 text-sm break-words whitespace-pre-wrap " +
                (message.fromMe ? "rounded-br-sm bg-accent text-on-accent" : "rounded-bl-sm bg-surface-raised text-ink")
              }
            >
              {message.body}
            </p>
            <span className="px-1 text-[10px] text-muted">{timeLabel(message.createdAt)}</span>
          </div>
        ))}
        <div ref={listEndRef} />
      </div>

      {error && (
        <p role="alert" className="text-center text-sm text-danger">
          {error}
        </p>
      )}

      <form onSubmit={(event) => void handleSend(event)} className="flex gap-2">
        <TextInput
          aria-label={`Message ${friend.name}`}
          placeholder={`Message ${friend.name}`}
          maxLength={CHAT_MESSAGE_MAX_LENGTH}
          autoComplete="off"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <Button type="submit" className="shrink-0" disabled={isSending || draft.trim().length === 0}>
          Send
        </Button>
      </form>
    </section>
  );
}
