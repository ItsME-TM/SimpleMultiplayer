"use client";

import { useEffect, useRef, useState } from "react";
import { loadMovePredictor, type MovePredictor } from "@/lib/games/predictors";
import { loadMovePreviewer, type MovePreviewer } from "@/lib/games/previews";
import type { BaseGameState, GameType, Seat } from "@/lib/games/types";
import type { MoveResult } from "@/lib/client/roomsApi";
import type { Room } from "@/lib/rooms/types";

interface OptimisticMovesOptions {
  /** The latest room from the server (API responses and realtime). */
  room: Room | null;
  mySeat: Seat | null;
  /** The player's own secret view as last loaded (their hand, their ships), or null. */
  privateView: unknown;
  /** The room version `privateView` belongs to, or null when none is loaded. */
  privateViewVersion: number | null;
  /** Saves one move on the server and returns the saved room (and the mover's new secret view). */
  sendMove: (move: unknown) => Promise<MoveResult>;
  applyRoomUpdate: (room: Room) => void;
  /** Stores the secret view that came back with a move, for the saved room's version. */
  applyPrivateView: (room: Room, view: unknown) => void;
  onError: (message: string) => void;
}

interface LoadedHelpers {
  gameType: GameType;
  predict: MovePredictor | null;
  preview: MovePreviewer | null;
}

/** A secret view shown before the server has confirmed it, for a move made on top of `baseVersion`. */
interface PrivateViewOverride {
  roomId: string;
  baseVersion: number;
  view: unknown;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}

/** Said when a move that was already shown on the board is taken back. */
function undoneMessage(error: unknown): string {
  return `Your move was undone. ${errorMessage(error)}`;
}

/**
 * Shows the player's own move straight away, then saves it in the background.
 *
 * - Games whose moves can be predicted (predictors.ts) apply the move to a local copy of the
 *   room with the same engine the server uses, so the board shows the whole result on tap.
 *   Moves go to the server one at a time, in order, so a player can keep going on a bonus
 *   turn without waiting.
 * - Other games (hidden cards, secret picks, dice) show what can be known at once
 *   (previews.ts): the card leaves the hand, the pick is locked in. While that move is saving
 *   the board waits for its result before taking another move, and `pendingMove` lets the
 *   board show the move as on its way (dice rolling, a card turning over).
 *
 * When the server answers, its room replaces the local copy. If it refuses a move (or can't be
 * reached), the local copy is dropped, the board goes back to the server's room, and a
 * message says the move was undone and why.
 */
export function useOptimisticMoves({
  room,
  mySeat,
  privateView,
  privateViewVersion,
  sendMove,
  applyRoomUpdate,
  applyPrivateView,
  onError,
}: OptimisticMovesOptions) {
  const gameType = room?.game_type;
  const [loaded, setLoaded] = useState<LoadedHelpers | null>(null);
  const [optimisticRoom, setOptimisticRoom] = useState<Room | null>(null);
  const [viewOverride, setViewOverride] = useState<PrivateViewOverride | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  // A move whose result only the server knows; the board takes no other move until it's back.
  const [pendingMove, setPendingMove] = useState<{ roomId: string; move: unknown } | null>(null);

  // Moves go out one after another; a failed move cancels the ones queued behind it.
  const sendQueue = useRef<Promise<void>>(Promise.resolve());
  const queueGeneration = useRef(0);
  const movesInFlight = useRef(0);

  useEffect(() => {
    if (!gameType) {
      return;
    }
    let isActive = true;
    Promise.all([loadMovePredictor(gameType), loadMovePreviewer(gameType)])
      .then(([predict, preview]) => {
        if (isActive) {
          setLoaded({ gameType, predict, preview });
        }
      })
      .catch(() => {
        // Without helpers a move still shows as on its way and waits for the server.
        if (isActive) {
          setLoaded({ gameType, predict: null, preview: null });
        }
      });
    return () => {
      isActive = false;
    };
  }, [gameType]);

  const helpers = loaded && loaded.gameType === gameType ? loaded : null;
  const predict = helpers?.predict ?? null;
  const shownRoom = optimisticRoom && room && optimisticRoom.id === room.id ? optimisticRoom : room;
  const shownPendingMove = pendingMove && room && pendingMove.roomId === room.id ? pendingMove.move : null;
  // A previewed secret view shows while its move is saving, and after that until the view
  // loaded for the saved room replaces it.
  const showOverride =
    viewOverride !== null &&
    room !== null &&
    viewOverride.roomId === room.id &&
    (shownPendingMove !== null || (privateViewVersion !== null && privateViewVersion <= viewOverride.baseVersion));
  const shownPrivateView = showOverride ? viewOverride.view : privateView;

  function finishMove() {
    movesInFlight.current -= 1;
    setPendingCount(movesInFlight.current);
    if (movesInFlight.current === 0) {
      // The server's room (already applied) takes over from the local copy.
      setOptimisticRoom(null);
      setPendingMove(null);
    }
  }

  function rollBack(error: unknown) {
    queueGeneration.current += 1;
    setOptimisticRoom(null);
    setViewOverride(null);
    setPendingMove(null);
    onError(undoneMessage(error));
  }

  function queueSend(move: unknown) {
    movesInFlight.current += 1;
    setPendingCount(movesInFlight.current);

    const generation = queueGeneration.current;
    sendQueue.current = sendQueue.current.then(async () => {
      if (generation !== queueGeneration.current) {
        finishMove();
        return;
      }
      try {
        const result = await sendMove(move);
        applyRoomUpdate(result.room);
        applyPrivateView(result.room, result.view);
      } catch (error) {
        rollBack(error);
      }
      finishMove();
    });
  }

  /** Shows the move at once and saves it in the background. Returns false when no game is being played. */
  function submitMove(move: unknown): boolean {
    if (!shownRoom || mySeat === null || shownRoom.status !== "playing") {
      return false;
    }

    if (predict) {
      const outcome = predict(shownRoom.state as BaseGameState, mySeat, move);
      if (!outcome.ok) {
        // Same engine as the server, so the move would be refused there too.
        onError(outcome.error);
        return true;
      }
      setOptimisticRoom({
        ...shownRoom,
        state: outcome.state,
        status: outcome.state.result.status === "ongoing" ? "playing" : "finished",
      });
      queueSend(move);
      return true;
    }

    if (shownPendingMove !== null || movesInFlight.current > 0) {
      // The last move's result isn't back yet; the board is waiting for it.
      return true;
    }

    const outcome = helpers?.preview?.(shownRoom.state as BaseGameState, mySeat, move, shownPrivateView) ?? null;
    if (outcome && !outcome.ok) {
      onError(outcome.error);
      return true;
    }
    if (outcome) {
      const { state, privateView: nextView } = outcome.preview;
      setOptimisticRoom({ ...shownRoom, state, status: state.result.status === "ongoing" ? "playing" : "finished" });
      if (nextView !== undefined) {
        setViewOverride({ roomId: shownRoom.id, baseVersion: shownRoom.version, view: nextView });
      }
    }
    setPendingMove({ roomId: shownRoom.id, move });
    queueSend(move);
    return true;
  }

  return {
    /** The room to draw: the server's room plus this player's moves that are still saving. */
    room: shownRoom,
    /** The player's secret view, including the effect of a move that is still saving. */
    privateView: shownPrivateView,
    /** A move whose result only the server knows, still on its way (null when none). */
    pendingMove: shownPendingMove,
    submitMove,
    canPredict: predict !== null,
    /** True while such a move is saving: the board takes no other move until its result is back. */
    isWaiting: shownPendingMove !== null,
    isSaving: pendingCount > 0,
  };
}
