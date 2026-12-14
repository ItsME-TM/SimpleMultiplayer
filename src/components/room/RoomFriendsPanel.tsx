"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AvatarBadge } from "@/components/account/AvatarBadge";
import { Button } from "@/components/ui/Button";
import { addFriendFromRoom, fetchFriends, friendRequestMessage, inviteFriend } from "@/lib/client/socialApi";
import type { PlayerCredentials, RoomPlayer } from "@/lib/rooms/types";
import type { PublicPlayer } from "@/lib/store/account";

interface RoomFriendsPanelProps {
  code: string;
  player: PlayerCredentials;
  members: RoomPlayer[];
  roomHasSpace: boolean;
  /** Open by default in a lobby or waiting room, where inviting is the next thing to do. */
  defaultOpen?: boolean;
}

const SMALL_BUTTON = "px-3 py-1.5 text-xs";

/**
 * For signed-in players: invite friends into this room (they get a live pop-up), and add the
 * people you just played with as friends. Members with an avatar are signed in; guests can't be added.
 */
export function RoomFriendsPanel({ code, player, members, roomHasSpace, defaultOpen = false }: RoomFriendsPanelProps) {
  const [friends, setFriends] = useState<PublicPlayer[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  // What happened per friend / per room member, shown next to their button.
  const [notes, setNotes] = useState<Record<string, { text: string; isError: boolean }>>({});

  useEffect(() => {
    let isActive = true;
    fetchFriends()
      .then((list) => isActive && setFriends(list.friends))
      .catch((error: unknown) => isActive && setLoadError(error instanceof Error ? error.message : "Could not load your friends."));
    return () => {
      isActive = false;
    };
  }, []);

  const others = members.filter((member) => member.id !== player.id && member.avatar);

  async function run(id: string, work: () => Promise<string>) {
    setBusyId(id);
    try {
      const text = await work();
      setNotes((current) => ({ ...current, [id]: { text, isError: false } }));
    } catch (error) {
      const text = error instanceof Error ? error.message : "Something went wrong.";
      setNotes((current) => ({ ...current, [id]: { text, isError: true } }));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <details open={defaultOpen} className="group rounded-2xl border border-line bg-surface/60 px-4 py-3">
      <summary className="cursor-pointer list-none text-sm font-semibold select-none">
        👥 Friends <span className="text-muted group-open:hidden">· invite or add</span>
      </summary>

      <div className="mt-3 flex flex-col gap-4">
        {roomHasSpace && (
          <section>
            <p className="mb-2 text-xs font-semibold text-muted">Invite a friend to this room</p>
            {loadError && <p className="text-sm text-danger">{loadError}</p>}
            {friends === null && !loadError && <p className="animate-pulse text-sm text-muted">Loading…</p>}
            {friends?.length === 0 && (
              <p className="text-sm text-muted">
                No friends yet. Add someone below or on the{" "}
                <Link href="/friends" className="underline">
                  friends page
                </Link>
                .
              </p>
            )}
            {friends && friends.length > 0 && (
              <ul className="flex flex-col gap-1.5">
                {friends.map((friend) => {
                  const note = notes[`invite-${friend.id}`];
                  return (
                    <li key={friend.id} className="flex items-center gap-2">
                      <AvatarBadge avatarId={friend.avatar} frameId={friend.frame} size="sm" />
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold">{friend.name}</span>
                      {note && <span className={`text-xs ${note.isError ? "text-danger" : "text-success"}`}>{note.text}</span>}
                      {!note && (
                        <Button
                          className={SMALL_BUTTON}
                          disabled={busyId !== null}
                          onClick={() =>
                            void run(`invite-${friend.id}`, async () => {
                              await inviteFriend(code, player, friend.id);
                              return "Invited ✓";
                            })
                          }
                        >
                          Invite
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {others.length > 0 && (
          <section>
            <p className="mb-2 text-xs font-semibold text-muted">Add the people in this room</p>
            <ul className="flex flex-col gap-1.5">
              {others.map((member) => {
                const note = notes[`add-${member.id}`];
                return (
                  <li key={member.id} className="flex items-center gap-2">
                    <AvatarBadge avatarId={member.avatar} frameId={member.frame} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{member.name}</span>
                    {note ? (
                      <span className={`text-right text-xs ${note.isError ? "text-danger" : "text-success"}`}>{note.text}</span>
                    ) : (
                      <Button
                        variant="secondary"
                        className={SMALL_BUTTON}
                        disabled={busyId !== null}
                        onClick={() =>
                          void run(`add-${member.id}`, async () => {
                            const { result, friends: list } = await addFriendFromRoom(code, player, member.id);
                            setFriends(list.friends);
                            return friendRequestMessage(result, member.name);
                          })
                        }
                      >
                        Add friend
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </details>
  );
}
