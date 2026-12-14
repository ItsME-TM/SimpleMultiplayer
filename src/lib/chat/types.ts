/** One chat message between two friends, as the browser shows it. */
export interface ChatMessage {
  id: number;
  /** True when the signed-in player sent it. */
  fromMe: boolean;
  body: string;
  createdAt: string;
}

/** Longest message a player can send. The database enforces the same limit. */
export const CHAT_MESSAGE_MAX_LENGTH = 500;

/** A friend_messages row as the database and Realtime return it. */
export interface FriendMessageRow {
  id: number;
  sender_id: string;
  recipient_id: string;
  sender_name: string;
  body: string;
  created_at: string;
  read_at: string | null;
}

export function chatMessageOf(row: FriendMessageRow, myUserId: string): ChatMessage {
  return { id: row.id, fromMe: row.sender_id === myUserId, body: row.body, createdAt: row.created_at };
}
