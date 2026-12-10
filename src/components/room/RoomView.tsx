"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { GameBoard } from "@/components/games/GameBoard";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { usePlayer } from "@/hooks/usePlayer";
import { usePrivateView } from "@/hooks/usePrivateView";
import { useRoom } from "@/hooks/useRoom";
import { joinRoom, requestRematch, sendMove } from "@/lib/client/roomsApi";
import { getGameInfo } from "@/lib/games/catalog";
import { PLAYER_COUNT } from "@/lib/games/shared";
import { getStatusMessage, type StatusTone } from "@/lib/games/status";
import type { BaseGameState, Seat } from "@/lib/games/types";
import type { PlayerCredentials, Room } from "@/lib/rooms/types";
import { JoinPanel } from "./JoinPanel";
import { PlayersBar } from "./PlayersBar";
import { RoomCodeChip } from "./RoomCodeChip";
import { SharePanel } from "./SharePanel";

const STATUS_TONE_CLASS: Record<StatusTone, string> = {
  neutral: "text-ink",
  good: "text-success",
  bad: "text-danger",
  waiting: "text-muted",
};

function findMySeat(room: Room, playerId: string | undefined): Seat | null {
  const seatIndex = room.players.findIndex((roomPlayer) => roomPlayer.id === playerId);
  return seatIndex === -1 ? null : (seatIndex as Seat);
}

/** The seat whose turn it is, used to highlight a player card (none for simultaneous games). */
function findActiveSeat(room: Room<BaseGameState>): Seat | null {
  if (room.status !== "playing") {
    return null;
  }
  const state = room.state as BaseGameState & { turnSeat?: Seat };
  return state.turnSeat ?? null;
}

function CenteredMessage({ children }: { children: ReactNode }) {
  return (
    <Panel className="mx-auto mt-10 w-full max-w-md text-center">
      {children}
    </Panel>
  );
}

export function RoomView({ code }: { code: string }) {
  const { player, isLoaded, savePlayerName } = usePlayer();
  const { room, isLoading, loadError, applyRoomUpdate } = useRoom(code);
  const [isSending, setIsSending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const isSeated = Boolean(room && player && room.players.some((roomPlayer) => roomPlayer.id === player.id));
  const needsPrivateView = Boolean(room && isSeated && getGameInfo(room.game_type).hasPrivateView);
  const privateView = usePrivateView(room, player ?? null, needsPrivateView);

  async function runAction(action: () => Promise<Room>) {
    setIsSending(true);
    setActionError(null);
    try {
      const updatedRoom = await action();
      applyRoomUpdate(updatedRoom);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      setIsSending(false);
    }
  }

  function withPlayer(action: (credentials: PlayerCredentials) => Promise<Room>) {
    if (!player) {
      return;
    }
    void runAction(() => action(player));
  }

  if (loadError) {
    return (
      <CenteredMessage>
        <p className="mb-4 text-danger">{loadError}</p>
        <Link href="/" className="text-accent underline">
          Back to games
        </Link>
      </CenteredMessage>
    );
  }

  if (isLoading || !room || !isLoaded) {
    return (
      <CenteredMessage>
        <p className="animate-pulse text-muted">Loading room {code}…</p>
      </CenteredMessage>
    );
  }

  const gameRoom = room as Room<BaseGameState>;
  const gameInfo = getGameInfo(room.game_type);
  const mySeat = findMySeat(room, player?.id);
  const isSpectator = mySeat === null;
  const roomHasFreeSeat = room.players.length < PLAYER_COUNT;
  const status = getStatusMessage(gameRoom, mySeat);
  const hostName = room.players[0]?.name ?? "A friend";

  return (
    <div className="flex flex-col gap-3 sm:gap-5">
      <div className="flex items-center gap-2">
        <Link
          href="/"
          aria-label="All games"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line text-muted transition hover:border-accent hover:text-ink"
        >
          ←
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-lg font-bold sm:text-2xl">
          <span aria-hidden>{gameInfo.icon}</span> {gameInfo.name}
        </h1>
        <RoomCodeChip code={room.code} />
      </div>

      <PlayersBar players={room.players} mySeat={mySeat} activeSeat={findActiveSeat(gameRoom)} />

      {isSpectator && roomHasFreeSeat && (
        <JoinPanel
          hostName={hostName}
          savedName={player?.name ?? ""}
          isSending={isSending}
          onJoin={(name) => {
            const credentials = savePlayerName(name);
            void runAction(() => joinRoom(code, credentials));
          }}
        />
      )}

      {isSpectator && !roomHasFreeSeat && (
        <p className="text-center text-sm text-muted">This room is full - you are watching as a spectator 👀</p>
      )}

      {room.status === "waiting" && !isSpectator && <SharePanel code={room.code} />}

      {room.status !== "waiting" && (
        <Panel className="flex flex-col gap-3 sm:gap-5">
          <p aria-live="polite" className={`text-center text-base font-semibold sm:text-lg ${STATUS_TONE_CLASS[status.tone]}`}>
            {status.text}
          </p>

          {/* Shown next to the board so it is visible without scrolling on phones. */}
          {actionError && (
            <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-center text-sm text-danger">
              {actionError}
            </p>
          )}

          <GameBoard
            room={room}
            mySeat={mySeat}
            isSending={isSending}
            privateView={privateView}
            onMove={(move) => withPlayer((credentials) => sendMove(code, credentials, move))}
          />

          {room.status === "finished" && !isSpectator && (
            <Button
              className="mx-auto"
              disabled={isSending}
              onClick={() => withPlayer((credentials) => requestRematch(code, credentials))}
            >
              Play again 🔁
            </Button>
          )}
        </Panel>
      )}

      {room.status === "waiting" && actionError && (
        <p role="alert" className="text-center text-sm text-danger">
          {actionError}
        </p>
      )}
    </div>
  );
}
