"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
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
import {
  claimTimeoutWin,
  joinRoom,
  leaveRoom,
  requestRematch,
  resignGame,
  returnToLobby,
  sendEmote,
  sendMove,
  startGame,
} from "@/lib/client/roomsApi";
import { getGameInfo, maxPlayersOf, minPlayersOf } from "@/lib/games/catalog";
import { canForfeit } from "@/lib/games/forfeit";
import { shownSeries, winnersOf } from "@/lib/games/shared";
import { getStatusMessage, type StatusTone } from "@/lib/games/status";
import type { BaseGameState, Seat } from "@/lib/games/types";
import { MAX_ROOM_MEMBERS, roomMembers, type PlayerCredentials, type Room } from "@/lib/rooms/types";
import type { PlayerEmotes, SeatEmotes } from "@/hooks/useRoomEmotes";
import type { Account } from "@/lib/store/account";
import { EmoteBar } from "./EmoteBar";
import { GameOverCard } from "./GameOverCard";
import { HowToPlay } from "./HowToPlay";
import { JoinPanel } from "./JoinPanel";
import { LobbyPanel } from "./LobbyPanel";
import { PlayersBar } from "./PlayersBar";
import { RoomFriendsPanel } from "./RoomFriendsPanel";
import { RoomCodeChip } from "./RoomCodeChip";
import { SharePanel } from "./SharePanel";
import { TimeoutClaim } from "./TimeoutClaim";

const STATUS_TONE_CLASS: Record<StatusTone, string> = {
  neutral: "text-ink",
  good: "text-success",
  bad: "text-danger",
  waiting: "text-muted",
};

function findMySeat(room: Room, playerId: string | undefined): Seat | null {
  const seatIndex = room.players.findIndex((roomPlayer) => roomPlayer.id === playerId);
  return seatIndex === -1 ? null : seatIndex;
}

const NO_MEMBERS: readonly string[] = [];

/** Emotes arrive per player; player cards are per position in `players`. */
function emotesBySeat(players: readonly { id: string }[], playerEmotes: PlayerEmotes): SeatEmotes {
  const bySeat: SeatEmotes = {};
  players.forEach((roomPlayer, seat) => {
    bySeat[seat] = playerEmotes[roomPlayer.id];
  });
  return bySeat;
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
      // A new game: forget the last game's "+coins", so a rematch never shows it again.
      void Promise.resolve().then(() => setEarned(null));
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

function lookKey(look: { avatar?: string; frame?: string; nameFx?: string; badge?: string }): string {
  return [look.avatar, look.frame, look.nameFx, look.badge].join("|");
}

/**
 * Someone who buys or puts on a frame, name effect, badge or avatar while in a room re-joins
 * quietly so everyone sees the new look. The server keeps the old look if the account doesn't match.
 */
function useShowLatestLook(
  code: string,
  room: Room | null,
  player: PlayerCredentials | null,
  account: Account | null,
  applyRoomUpdate: (room: Room) => void,
) {
  const me = room && player ? roomMembers(room).find((member) => member.id === player.id) : undefined;
  const wanted = account ? lookKey(account) : null;
  const shown = me ? lookKey(me) : null;
  const lastTried = useRef<string | null>(null);

  useEffect(() => {
    if (!player || !wanted || shown === null || wanted === shown || lastTried.current === wanted) {
      return;
    }
    lastTried.current = wanted;
    joinRoom(code, player)
      .then(applyRoomUpdate)
      .catch(() => {
        // Only cosmetic: the old look stays until the next visit.
      });
  }, [code, player, wanted, shown, applyRoomUpdate]);
}

/** What a waiting move is doing, for moves whose result only the server knows. */
const PENDING_TEXT: Partial<Record<NonNullable<Room["game_type"]>, (move: unknown) => string | null>> = {
  "go-fish": () => "Asking…",
  "twenty-one": (move) => (actionOf(move) === "hit" ? "Drawing a card…" : null),
  "bluff-dice": (move) => (actionOf(move) === "call" ? "Lifting the cups…" : null),
  "i-doubt-it": (move) => (actionOf(move) === "doubt" ? "Turning the cards over…" : null),
  "crazy-eights": (move) => (actionOf(move) === "draw" ? "Drawing a card…" : null),
  "word-race": () => "Checking your letter…",
};

function actionOf(move: unknown): unknown {
  return typeof move === "object" && move !== null && "action" in move ? move.action : null;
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
  // "End game" needs a second tap so a stray touch can't stop everyone's game.
  const [confirmEndVersion, setConfirmEndVersion] = useState<number | null>(null);
  // Giving up and leaving need a second tap too.
  const [confirmResignVersion, setConfirmResignVersion] = useState<number | null>(null);
  const [confirmLeaveVersion, setConfirmLeaveVersion] = useState<number | null>(null);
  const router = useRouter();
  const isSeated = Boolean(room && player && room.players.some((roomPlayer) => roomPlayer.id === player.id));
  const needsPrivateView = Boolean(
    room && isSeated && room.game_type && room.status !== "lobby" && getGameInfo(room.game_type).hasPrivateView,
  );
  const loadedPrivateView = usePrivateView(room, player ?? null, needsPrivateView);
  const emotes = useRoomEmotes(room?.id, room ? roomMembers(room).map((member) => member.id) : NO_MEMBERS);
  const { session, account } = useAuth();
  useShowLatestLook(code, room, player ?? null, account, applyRoomUpdate);
  const coinsEarned = useCoinsEarned(room?.status, Boolean(session), account?.coins);
  const optimistic = useOptimisticMoves({
    room,
    mySeat: room ? findMySeat(room, player?.id) : null,
    privateView: loadedPrivateView.view,
    privateViewVersion: loadedPrivateView.version,
    applyPrivateView: (savedRoom, view) => loadedPrivateView.seed(savedRoom.code, savedRoom.version, view),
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

  async function leave() {
    if (!player) {
      return;
    }
    setIsSending(true);
    setActionError(null);
    try {
      await leaveRoom(code, player);
      router.push("/");
    } catch (error) {
      showError(error instanceof Error ? error.message : "Something went wrong.");
      setIsSending(false);
    }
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
    // Every game shows the move at once (fully or as "on its way") and saves it in the background.
    if (!optimistic.submitMove(move)) {
      withPlayer((credentials) => sendMove(code, credentials, move).then((result) => result.room));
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
  const gameInfo = room.game_type && room.status !== "lobby" ? getGameInfo(room.game_type) : null;
  // Boards with their own animation (dice, digging, flipping) show it themselves.
  const pendingText =
    optimistic.pendingMove !== null && room.game_type
      ? (PENDING_TEXT[room.game_type]?.(optimistic.pendingMove) ?? null)
      : null;
  const members = roomMembers(room);
  const hostId = members[0]?.id;
  const isMember = Boolean(player && members.some((member) => member.id === player.id));
  const mySeat = findMySeat(room, player?.id);
  const isSpectator = mySeat === null;
  const roomHasSpace = members.length < MAX_ROOM_MEMBERS;
  const status = getStatusMessage(gameRoom, mySeat);
  const hostName = members[0]?.name ?? "A friend";
  const { result } = gameRoom.state;
  const viewerWon = result.status === "win" && result.winnerSeat !== null && (isSpectator || winnersOf(result).includes(mySeat));
  const watchers = members.filter((member) => !room.players.some((roomPlayer) => roomPlayer.id === member.id));
  const canStartEarly =
    room.status === "waiting" && gameInfo !== null && isMember && room.players.length >= minPlayersOf(gameInfo);
  const isConfirmingEnd = confirmEndVersion === room.version;
  const isConfirmingResign = confirmResignVersion === room.version;
  const isConfirmingLeave = confirmLeaveVersion === room.version;
  const isTwoPlayerGame = canForfeit(room.players.length);
  // A seated player who left can't play a rematch, so the room picks another game instead.
  const seatLeft = room.players.find((seated) => !members.some((member) => member.id === seated.id));
  const opponentName = mySeat !== null ? (room.players[mySeat === 0 ? 1 : 0]?.name ?? "Your opponent") : "";
  const leavingGivesUp = room.status === "playing" && !isSpectator && isTwoPlayerGame;
  const leavingEndsGame = room.status === "playing" && !isSpectator && !isTwoPlayerGame;

  // Signed-in players can invite friends and add the people they play with.
  const friendsPanel =
    session && player && isMember ? (
      <RoomFriendsPanel
        code={room.code}
        player={player}
        members={members}
        roomHasSpace={roomHasSpace}
        defaultOpen={room.status === "lobby" || room.status === "waiting"}
      />
    ) : null;

  function start(gameType: NonNullable<Room["game_type"]>, playerIds?: string[]) {
    withPlayer((credentials) => startGame(code, credentials, gameType, playerIds));
  }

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
          {gameInfo ? (
            <>
              <span aria-hidden>{gameInfo.icon}</span> {gameInfo.name}
            </>
          ) : (
            <>
              <span aria-hidden>🎪</span> Game room
            </>
          )}
        </h1>
        <RoomCodeChip code={room.code} />
      </div>

      {gameInfo ? (
        <PlayersBar
          players={room.players}
          seatCount={room.status === "waiting" ? maxPlayersOf(gameInfo) : room.players.length}
          mySeat={mySeat}
          activeSeat={findActiveSeat(gameRoom)}
          hostId={hostId}
          emotes={emotesBySeat(room.players, emotes)}
          seriesWins={room.status === "waiting" ? null : (shownSeries(gameRoom.state, room.players.length)?.wins ?? null)}
        />
      ) : (
        <PlayersBar
          players={members}
          seatCount={Math.max(members.length, 2)}
          mySeat={player ? members.findIndex((member) => member.id === player.id) : null}
          activeSeat={null}
          hostId={hostId}
          emotes={emotesBySeat(members, emotes)}
        />
      )}

      {gameInfo && watchers.length > 0 && (
        <p className="text-center text-xs text-muted">
          👀 Watching: {watchers.map((member) => (member.id === player?.id ? "you" : member.name)).join(", ")}
        </p>
      )}

      {isMember && members.length >= 2 && (
        <EmoteBar
          ownedItemIds={account?.ownedItemIds ?? []}
          isSignedIn={Boolean(session)}
          onSend={(emoteId) => (player ? sendEmote(code, player, emoteId) : Promise.resolve())}
        />
      )}

      {!isMember && roomHasSpace && (
        <JoinPanel
          hostName={hostName}
          savedName={player?.name ?? ""}
          isSending={isSending}
          buttonLabel={room.status === "waiting" && gameInfo && room.players.length < maxPlayersOf(gameInfo) ? "Join game" : "Join room"}
          memberNames={members.map((member) => member.name)}
          onJoin={(name) => {
            // Saving the name can fail (e.g. storage blocked); inside the action it shows as an error.
            void runAction(async () => joinRoom(code, savePlayerName(name)));
          }}
        />
      )}

      {!isMember && !roomHasSpace && (
        <p className="text-center text-sm text-muted">This room is full - you are watching as a spectator 👀</p>
      )}

      {(room.status === "waiting" || room.status === "lobby") && isMember && <SharePanel code={room.code} />}

      {(room.status === "waiting" || room.status === "lobby") && friendsPanel}

      {room.status === "waiting" && room.game_type && <HowToPlay gameType={room.game_type} defaultOpen />}

      {room.status === "waiting" && isMember && (
        <div className="flex flex-wrap justify-center gap-2">
          {canStartEarly && gameInfo && maxPlayersOf(gameInfo) > room.players.length && (
            <Button disabled={isSending} onClick={() => room.game_type && start(room.game_type)}>
              Start now with {room.players.length} players ▶
            </Button>
          )}
          <Button variant="secondary" disabled={isSending} onClick={() => withPlayer((credentials) => returnToLobby(code, credentials))}>
            Pick a different game
          </Button>
        </div>
      )}

      {room.status === "lobby" && (
        <LobbyPanel
          members={members}
          myId={player?.id}
          canPick={isMember}
          isSending={isSending}
          lastGame={room.game_type}
          onStart={(gameType, playerIds) => start(gameType, playerIds)}
        />
      )}

      {room.status !== "waiting" && room.status !== "lobby" && (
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

          {pendingText && (
            <p className="animate-pending text-center text-sm font-semibold text-muted" role="status">
              {pendingText}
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
              isSending={optimistic.isWaiting || isSending}
              privateView={optimistic.privateView}
              pendingMove={optimistic.pendingMove}
              onMove={playMove}
            />
          </BoardFeedback>

          {room.status === "finished" && <GameOverCard room={gameRoom} mySeat={mySeat} />}

          {coinsEarned !== null && (
            <p className="animate-pop-in text-center font-bold text-warning">🪙 +{coinsEarned} coins!</p>
          )}

          {room.status === "finished" && room.players.length >= 2 && room.players.every((seated) => seated.avatar) && (
            <p className="text-center text-xs text-muted">
              Everyone here is signed in, so this game counts for the{" "}
              <Link href="/leaderboard" className="underline">
                leaderboard 🏆
              </Link>
            </p>
          )}

          {room.status === "finished" && !isSpectator && !session && (
            <p className="text-center text-xs text-muted">
              <Link href="/account" className="underline">Sign in</Link> to earn coins and climb the leaderboard.
            </p>
          )}

          {room.status === "finished" && seatLeft && (
            <p className="text-center text-xs text-muted">{seatLeft.name} left the room, so pick another game to play on.</p>
          )}

          {room.status === "finished" && isMember && (
            <div className="flex flex-wrap justify-center gap-2">
              {!isSpectator && !seatLeft && (
                <Button disabled={isSending} onClick={() => withPlayer((credentials) => requestRematch(code, credentials))}>
                  Rematch 🔁
                </Button>
              )}
              <Button
                variant="secondary"
                disabled={isSending}
                onClick={() => withPlayer((credentials) => returnToLobby(code, credentials))}
              >
                Pick another game 🎪
              </Button>
            </div>
          )}

          {room.status === "playing" && mySeat !== null && (
            <TimeoutClaim
              room={room as Room<BaseGameState>}
              mySeat={mySeat}
              isSending={isSending}
              onClaim={() => withPlayer((credentials) => claimTimeoutWin(code, credentials))}
            />
          )}

          {room.status === "playing" && !isSpectator && (
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
              {isTwoPlayerGame && (
                <button
                  type="button"
                  disabled={isSending}
                  onClick={() => {
                    if (isConfirmingResign) {
                      setConfirmResignVersion(null);
                      withPlayer((credentials) => resignGame(code, credentials));
                    } else {
                      setConfirmResignVersion(room.version);
                    }
                  }}
                  className={`text-xs underline ${isConfirmingResign ? "font-semibold text-danger" : "text-muted"}`}
                >
                  {isConfirmingResign ? `Tap again to give up (${opponentName} wins)` : "Give up 🏳️"}
                </button>
              )}
              <button
                type="button"
                disabled={isSending}
                onClick={() => {
                  if (isConfirmingEnd) {
                    setConfirmEndVersion(null);
                    withPlayer((credentials) => returnToLobby(code, credentials));
                  } else {
                    setConfirmEndVersion(room.version);
                  }
                }}
                className={`text-xs underline ${isConfirmingEnd ? "font-semibold text-danger" : "text-muted"}`}
              >
                {isConfirmingEnd ? "Tap again to end this game for everyone" : "End game and pick another"}
              </button>
            </div>
          )}
        </Panel>
      )}

      {room.status === "finished" && friendsPanel}

      {room.status !== "waiting" && room.status !== "lobby" && room.game_type && (
        <HowToPlay key={room.game_type} gameType={room.game_type} />
      )}

      {(room.status === "waiting" || room.status === "lobby") && actionError && (
        <p role="alert" className="text-center text-sm text-danger">
          {actionError}
        </p>
      )}

      {isMember && (
        <button
          type="button"
          disabled={isSending}
          onClick={() => {
            if (isConfirmingLeave) {
              setConfirmLeaveVersion(null);
              void leave();
            } else {
              setConfirmLeaveVersion(room.version);
            }
          }}
          className={`mx-auto text-xs underline ${isConfirmingLeave ? "font-semibold text-danger" : "text-muted"}`}
        >
          {isConfirmingLeave
            ? leavingGivesUp
              ? `Tap again to leave (${opponentName} wins this game)`
              : leavingEndsGame
                ? "Tap again to leave (this ends the game for everyone)"
                : "Tap again to leave the room"
            : "Leave room 🚪"}
        </button>
      )}
    </div>
  );
}
