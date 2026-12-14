"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { AvatarBadge } from "@/components/account/AvatarBadge";
import { PlayerName } from "@/components/account/PlayerName";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { TextInput } from "@/components/ui/TextInput";
import { useAuth } from "@/lib/client/auth";
import {
  addFriendByCode,
  answerFriend,
  fetchFriends,
  friendRequestMessage,
  type FriendAction,
  type FriendsList,
} from "@/lib/client/socialApi";
import type { PublicPlayer } from "@/lib/store/account";

function PersonRow({ person, children }: { person: PublicPlayer; children?: ReactNode }) {
  return (
    <li className="flex items-center gap-3 rounded-xl bg-surface-raised px-3 py-2">
      <AvatarBadge avatarId={person.avatar} frameId={person.frame} size="sm" />
      <PlayerName name={person.name} look={person} className="min-w-0 flex-1 font-semibold" />
      <div className="flex shrink-0 gap-1.5">{children}</div>
    </li>
  );
}

const SMALL_BUTTON = "px-3 py-1.5 text-xs";

export function FriendsView() {
  const { isLoaded, session, account } = useAuth();
  const [list, setList] = useState<FriendsList | null>(null);
  const [code, setCode] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  // "Remove" needs a second tap so a stray touch can't drop a friend.
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [wasCopied, setWasCopied] = useState(false);
  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) {
      return;
    }
    let isActive = true;
    fetchFriends()
      .then((friends) => isActive && setList(friends))
      .catch((error: unknown) => {
        if (isActive) {
          setMessage({ text: error instanceof Error ? error.message : "Could not load your friends.", isError: true });
        }
      });
    return () => {
      isActive = false;
    };
  }, [userId]);

  if (!isLoaded) {
    return <p className="mt-10 animate-pulse text-center text-muted">Loading…</p>;
  }
  if (!session) {
    return (
      <Panel className="mx-auto mt-6 flex w-full max-w-md flex-col items-center gap-3 text-center">
        <h1 className="text-2xl font-bold">👥 Friends</h1>
        <p className="text-sm text-muted">Sign in to add friends, see who you play with and invite them straight into a room.</p>
        <Link href="/account" className="rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-on-accent hover:bg-accent-strong">
          Sign in
        </Link>
      </Panel>
    );
  }

  async function run(id: string, work: () => Promise<FriendsList>) {
    setBusyId(id);
    setMessage(null);
    try {
      setList(await work());
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Something went wrong.", isError: true });
    } finally {
      setBusyId(null);
    }
  }

  function answer(person: PublicPlayer, action: FriendAction) {
    setConfirmRemoveId(null);
    void run(person.id, () => answerFriend(person.id, action));
  }

  function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run("add", async () => {
      const { result, friends } = await addFriendByCode(code);
      setCode("");
      setMessage({ text: friendRequestMessage(result), isError: false });
      return friends;
    });
  }

  async function copyCode() {
    if (!account) {
      return;
    }
    try {
      await navigator.clipboard.writeText(account.friendCode);
      setWasCopied(true);
      setTimeout(() => setWasCopied(false), 2000);
    } catch {
      // Clipboard blocked: the code is on screen to read out instead.
    }
  }

  return (
    <Panel className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold">👥 Friends</h1>
        <p className="text-sm text-muted">Add friends to invite them straight into your rooms.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line p-4 text-center">
          <p className="text-sm text-muted">Your friend code</p>
          <p className="font-mono text-2xl font-bold tracking-[0.2em] text-accent">{account?.friendCode ?? "…"}</p>
          <Button variant="secondary" className={SMALL_BUTTON} disabled={!account} onClick={() => void copyCode()}>
            {wasCopied ? "Copied ✓" : "Copy code"}
          </Button>
        </div>

        <form onSubmit={handleAdd} className="flex flex-col justify-center gap-2">
          <label htmlFor="friend-code" className="text-sm font-semibold">
            Add a friend by their code
          </label>
          <div className="flex gap-2">
            <TextInput
              id="friend-code"
              placeholder="K7QM2XPA"
              maxLength={8}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              className="font-mono tracking-widest uppercase"
            />
            <Button type="submit" className="shrink-0" disabled={busyId === "add" || code.trim().length === 0}>
              Add
            </Button>
          </div>
          <p className="text-xs text-muted">You can also add players from a room after a game.</p>
        </form>
      </div>

      {message && (
        <p role={message.isError ? "alert" : "status"} className={`text-center text-sm ${message.isError ? "text-danger" : "text-success"}`}>
          {message.text}
        </p>
      )}

      {list === null && !message?.isError && <p className="animate-pulse text-center text-muted">Loading your friends…</p>}

      {list && list.incoming.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold">Friend requests ({list.incoming.length})</h2>
          <ul className="flex flex-col gap-1.5">
            {list.incoming.map((person) => (
              <PersonRow key={person.id} person={person}>
                <Button className={SMALL_BUTTON} disabled={busyId === person.id} onClick={() => answer(person, "accept")}>
                  Accept
                </Button>
                <Button variant="secondary" className={SMALL_BUTTON} disabled={busyId === person.id} onClick={() => answer(person, "decline")}>
                  Decline
                </Button>
              </PersonRow>
            ))}
          </ul>
        </section>
      )}

      {list && (
        <section>
          <h2 className="mb-2 font-semibold">Your friends ({list.friends.length})</h2>
          {list.friends.length === 0 ? (
            <p className="text-sm text-muted">No friends yet. Share your code, or add someone after a game.</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {list.friends.map((person) => (
                <PersonRow key={person.id} person={person}>
                  <button
                    type="button"
                    disabled={busyId === person.id}
                    onClick={() => (confirmRemoveId === person.id ? answer(person, "remove") : setConfirmRemoveId(person.id))}
                    className={`text-xs underline ${confirmRemoveId === person.id ? "font-semibold text-danger" : "text-muted"}`}
                  >
                    {confirmRemoveId === person.id ? "Tap again to remove" : "Remove"}
                  </button>
                </PersonRow>
              ))}
            </ul>
          )}
        </section>
      )}

      {list && list.outgoing.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold text-muted">Waiting for an answer</h2>
          <ul className="flex flex-col gap-1.5">
            {list.outgoing.map((person) => (
              <PersonRow key={person.id} person={person}>
                <Button variant="secondary" className={SMALL_BUTTON} disabled={busyId === person.id} onClick={() => answer(person, "decline")}>
                  Cancel
                </Button>
              </PersonRow>
            ))}
          </ul>
        </section>
      )}
    </Panel>
  );
}
