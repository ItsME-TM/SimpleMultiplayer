"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { TextInput } from "@/components/ui/TextInput";
import { useDesktopAutoFocus } from "@/hooks/useDesktopAutoFocus";
import { PLAYER_NAME_MAX_LENGTH } from "@/lib/rooms/types";

interface JoinPanelProps {
  hostName: string;
  savedName: string;
  /** Names of people already in the room, to spot someone joining a second time by mistake. */
  memberNames?: string[];
  isSending: boolean;
  buttonLabel?: string;
  onJoin: (name: string) => void;
}

export function JoinPanel({ hostName, savedName, memberNames = [], isSending, buttonLabel = "Join game", onJoin }: JoinPanelProps) {
  const [name, setName] = useState(savedName);
  const inputRef = useRef<HTMLInputElement>(null);
  useDesktopAutoFocus(inputRef);
  const hasName = name.trim().length > 0;
  const isTakenName = hasName && memberNames.some((member) => member.trim().toLowerCase() === name.trim().toLowerCase());

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (hasName) {
      onJoin(name);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 rounded-2xl border border-accent/50 bg-accent/10 p-5">
      <p className="font-semibold">{hostName} invited you to play!</p>
      <TextInput
        ref={inputRef}
        placeholder="Your name"
        autoComplete="nickname"
        enterKeyHint="go"
        maxLength={PLAYER_NAME_MAX_LENGTH}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      {isTakenName && (
        <p className="text-xs text-warning">
          Someone called {name.trim()} is already here. If that&apos;s you on another screen: on iPhone, Safari and the
          Home Screen app count as two different players, so open the room in the one you used before.
        </p>
      )}
      <Button type="submit" disabled={!hasName || isSending}>
        {isSending ? "Joining…" : buttonLabel}
      </Button>
    </form>
  );
}
