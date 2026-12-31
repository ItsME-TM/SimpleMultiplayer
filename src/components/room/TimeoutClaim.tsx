"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { serverNow } from "@/lib/client/serverClock";
import { canForfeit, lastMoveAt, seatsWaitedOn, TIMEOUT_MS, TIMEOUT_NOTICE_MS } from "@/lib/games/forfeit";
import type { BaseGameState, Seat } from "@/lib/games/types";
import type { Room } from "@/lib/rooms/types";

const TICK_MS = 5000;

/**
 * In a two-player game, once the other player hasn't moved for a minute this says so, and
 * after TIMEOUT_MS it offers to claim the win. The server checks the time again.
 */
export function TimeoutClaim({
  room,
  mySeat,
  isSending,
  onClaim,
}: {
  room: Room<BaseGameState>;
  mySeat: Seat;
  isSending: boolean;
  onClaim: () => void;
}) {
  const waitingOn = room.status === "playing" && canForfeit(room.players.length) ? seatsWaitedOn(room.state, 2) : null;
  const opponentSeat = waitingOn && !waitingOn.includes(mySeat) ? waitingOn[0] : null;
  const [now, setNow] = useState(() => serverNow());

  useEffect(() => {
    if (opponentSeat === null) {
      return;
    }
    const timer = window.setInterval(() => setNow(serverNow()), TICK_MS);
    return () => window.clearInterval(timer);
  }, [opponentSeat, room.version]);

  if (opponentSeat === null) {
    return null;
  }
  const idleMs = now - lastMoveAt(room.state, room.updated_at);
  if (idleMs < TIMEOUT_NOTICE_MS) {
    return null;
  }

  const name = room.players[opponentSeat]?.name ?? "Your opponent";
  const idleMinutes = Math.floor(idleMs / 60000);
  const limitMinutes = TIMEOUT_MS / 60000;
  if (idleMs < TIMEOUT_MS) {
    return (
      <p className="text-center text-xs text-muted" role="status">
        ⏱️ {name} hasn&apos;t moved for {idleMinutes} {idleMinutes === 1 ? "minute" : "minutes"}. You can claim the win
        after {limitMinutes}.
      </p>
    );
  }

  return (
    <div className="flex flex-col items-center gap-1">
      <p className="text-center text-xs text-muted">
        ⏱️ {name} hasn&apos;t moved for {idleMinutes} minutes.
      </p>
      <Button disabled={isSending} onClick={onClaim}>
        Claim the win ⏱️
      </Button>
    </div>
  );
}
