"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { TextInput } from "@/components/ui/TextInput";
import { useDesktopAutoFocus } from "@/hooks/useDesktopAutoFocus";
import { PLAYER_NAME_MAX_LENGTH } from "@/lib/rooms/types";

interface JoinPanelProps {
  hostName: string;
  savedName: string;
  isSending: boolean;
  buttonLabel?: string;
  onJoin: (name: string) => void;
}

export function JoinPanel({ hostName, savedName, isSending, buttonLabel = "Join game", onJoin }: JoinPanelProps) {
  const [name, setName] = useState(savedName);
  const inputRef = useRef<HTMLInputElement>(null);
  useDesktopAutoFocus(inputRef);
  const hasName = name.trim().length > 0;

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
      <Button type="submit" disabled={!hasName || isSending}>
        {isSending ? "Joining…" : buttonLabel}
      </Button>
    </form>
  );
}
