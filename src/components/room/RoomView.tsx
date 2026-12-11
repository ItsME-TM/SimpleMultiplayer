"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BoardFeedback } from "@/components/games/BoardFeedback";
import { haptic } from "@/components/games/feedback";
import { GameBoard } from "@/components/games/GameBoard";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { useOptimisticMoves } from "@/hooks/useOptimisticMoves";
import { usePlayer } from "@/hooks/usePlayer";
import { usePrivateView } from "@/hooks/usePrivateView";
import { useRoom } from "@/hooks/useRoom";
import { useRoomEmotes } from "@/hooks/useRoomEmotes";
import { refreshAccount, useAuth } from "@/lib/client/auth";
import { joinRoom, requestRematch, sendEmote, sendMove } from "@/lib/client/roomsApi";
import { getGameInfo } from "@/lib/games/catalog";
import { PLAYER_COUNT } from "@/lib/games/shared";
import { getStatusMessage, type StatusTone } from "@/lib/games/status";
import type { BaseGameState, Seat } from "@/lib/games/types";
import type { PlayerCredentials, Room } from "@/lib/rooms/types";
import { EmoteBar } from "./EmoteBar";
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

/**
 * After a game ends, re-reads the signed-in player's coins and returns how many they just won
 * (null while unknown or nothing was won). The server pays out; this only reports it.
 */
function useCoinsEarned(status: Room["status"] | undefined, isSignedIn: boolean, coins: number | undefined) {
  const coinsBeforeFinish = useRef<number | null>(null);
  const [earned, setEarned] = useState<number | null>(null);

  useEffect(() => {
    if (!isSignedIn) {
      return;
    }
    if (status === "playing" && coins !== undefined) {
      coinsBeforeFinish.current = coins;
      return;
    }
    if (status === "finished" && coinsBeforeFinish.current !== null) {
      const before = coinsBeforeFinish.current;
      coinsBeforeFinish.current = null;
      void refreshAccount().then((account) => {
        setEarned(account && account.coins > before ? account.coins - before : null);
      });
    }
  }, [status, isSignedIn, coins]);

  return status === "finished" ? earned : null;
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
  // Bumped on every error and every "not your turn" tap, so the message shakes again.
  const [errorCount, setErrorCount] = useState(0);
  const [waitTaps, setWaitTaps] = useState(0);
  const [lastStatus, setLastStatus] = useState<Room["status"] | null>(null);
  const [celebrateKey, setCelebrateKey] = useState<number | null>(null);
  const isSeated = Boolean(room && player && room.players.some((roomPlayer) => roomPlayer.id === player.id));
  const needsPrivateView = Boolean(room && isSeated && getGameInfo(room.game_type).hasPrivateView);
  const privateView = usePrivateView(room, player ?? null, needsPrivateView);
  const emotes = useRoomEmotes(room?.id);
  const { session, account } = useAuth();
  const coinsEarned = useCoinsEarned(room?.status, Boolean(session), account?.coins);
  const optimistic = useOptimisticMoves({
    room,
    mySeat: room ? findMySeat(room, player?.id) : null,
    sendMove: (move) => {
      if (!player) {
        return Promise.reject(new Error("Join the room to play."));
      }
      return sendMove(code, player, move);
    },
    applyRoomUpdate,
    onError: showError,
  });

  function showError(message: string) {
    setActionError(message);
    setErrorCount((count) => count + 1);
    haptic([20, 40, 20]);
  }

  async function runAction(action: () => Promise<Room>) {
    setIsSending(true);
    setActionError(null);
    try {
      const updatedRoom = await action();
      applyRoomUpdate(updatedRoom);
    } catch (error) {
      showError(error instanceof Error ? error.message : "Something went wrong.");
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

  function playMove(move: unknown) {
    setActionError(null);
    haptic(8);
    // Predictable games show the move at once and save it in the background.
    if (!optimistic.submitMove(move)) {
      withPlayer((credentials) => sendMove(code, credentials, move));
    }
  }

  // Confetti only when a game ends while you watch, not when opening a finished room.
  const shownStatus = (optimistic.room ?? room)?.status ?? null;
  if (shownStatus !== lastStatus) {
    setLastStatus(shownStatus);
    setCelebrateKey(lastStatus === "playing" && shownStatus === "finished" ? (celebrateKey ?? 0) + 1 : null);
  }

  if (isLoading || !room || !isLoaded) {
    return (
      <CenteredMessage>
        <p className="animate-pulse text-muted">Loading room {code}…</p>
      </CenteredMessage>
    );
  }

  // The board and status show this player's own moves before the server confirms them.
  const shownRoom = optimistic.room ?? room;
  const gameRoom = shownRoom as Room<BaseGameState>;
  const gameInfo = getGameInfo(room.game_type);
  const mySeat = findMySeat(room, player?.id);
  const isSpectator = mySeat === null;
  const roomHasFreeSeat = room.players.length < PLAYER_COUNT;
  const status = getStatusMessage(gameRoom, mySeat);
  const hostName = room.players[0]?.name ?? "A friend";
  const { result } = gameRoom.state;
  const viewerWon = result.status === "win" && result.winnerSeat !== null && (isSpectator || result.winnerSeat === mySeat);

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

      <PlayersBar players={room.players} mySeat={mySeat} activeSeat={findActiveSeat(gameRoom)} emotes={emotes} />

      {!isSpectator && room.players.length === PLAYER_COUNT && (
        <EmoteBar
          ownedItemIds={account?.ownedItemIds ?? []}
          isSignedIn={Boolean(session)}
          onSend={(emoteId) => (player ? sendEmote(code, player, emoteId) : Promise.resolve())}
        />
      )}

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
          <p
            key={`${status.text}-${waitTaps}`}
            aria-live="polite"
            className={
              `text-center text-base font-semibold sm:text-lg ${STATUS_TONE_CLASS[status.tone]} ` +
              (waitTaps > 0 && status.tone === "waiting" ? "animate-shake" : "animate-pop-in")
            }
          >
            {status.text}
          </p>

          {/* Shown next to the board so it is visible without scrolling on phones. */}
          {actionError && (
            <p
              key={errorCount}
              role="alert"
              className="animate-shake rounded-lg bg-danger/10 px-3 py-2 text-center text-sm text-danger"
            >
              {actionError}
            </p>
          )}

          <BoardFeedback
            isPlaying={gameRoom.status === "playing" && !isSpectator}
            isMyMove={gameRoom.status === "playing" && !isSpectator && status.tone === "good"}
            showCelebration={celebrateKey !== null && viewerWon}
            onWaitTap={() => setWaitTaps((count) => count + 1)}
          >
            <GameBoard
              room={shownRoom}
              mySeat={mySeat}
              isSending={optimistic.canPredict ? false : isSending}
              privateView={privateView}
              onMove={playMove}
            />
          </BoardFeedback>

          {coinsEarned !== null && (
            <p className="animate-pop-in text-center font-bold text-warning">🪙 +{coinsEarned} coins!</p>
          )}

          {room.status === "finished" && !isSpectator && !session && (
            <p className="text-center text-xs text-muted">
              <Link href="/account" className="underline">Sign in</Link> to earn coins for wins.
            </p>
          )}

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
