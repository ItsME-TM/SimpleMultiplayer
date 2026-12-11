"use client";

import { useEffect, useRef, useState } from "react";
import { loadMovePredictor, type MovePredictor } from "@/lib/games/predictors";
import type { BaseGameState, GameType, Seat } from "@/lib/games/types";
import type { Room } from "@/lib/rooms/types";

interface OptimisticMovesOptions {
  /** The latest room from the server (API responses and realtime). */
  room: Room | null;
  mySeat: Seat | null;
  /** Saves one move on the server and returns the saved room. */
  sendMove: (move: unknown) => Promise<Room>;
  applyRoomUpdate: (room: Room) => void;
  onError: (message: string) => void;
}

interface LoadedPredictor {
  gameType: GameType;
  predict: MovePredictor | null;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}

/**
 * Shows the player's own move straight away, then saves it in the background.
 *
 * For games whose moves can be predicted (see predictors.ts) the move is applied to a local copy
 * of the room with the same engine the server uses, so the board updates on tap. Moves are sent
 * to the server one at a time, in order, so a player can keep going on a bonus turn without
 * waiting. When the server answers, its room replaces the local copy; if it refuses a move, the
 * local copy is dropped (rolled back to the server's room) and the error is shown.
 *
 * For other games (hidden info, dice) `submitMove` returns false and the caller sends the move
 * the usual way.
 */
export function useOptimisticMoves({ room, mySeat, sendMove, applyRoomUpdate, onError }: OptimisticMovesOptions) {
  const gameType = room?.game_type;
  const [loaded, setLoaded] = useState<LoadedPredictor | null>(null);
  const [optimisticRoom, setOptimisticRoom] = useState<Room | null>(null);
  const [pendingCount, setPendingCount] = useState(0);

  // Moves go out one after another; a failed move cancels the ones queued behind it.
  const sendQueue = useRef<Promise<void>>(Promise.resolve());
  const queueGeneration = useRef(0);
  const movesInFlight = useRef(0);

  useEffect(() => {
    if (!gameType) {
      return;
    }
    let isActive = true;
    loadMovePredictor(gameType)
      .then((predict) => {
        if (isActive) {
          setLoaded({ gameType, predict });
        }
      })
      .catch(() => {
        // Without a predictor moves simply wait for the server, as before.
      });
    return () => {
      isActive = false;
    };
  }, [gameType]);

  const predict = loaded && loaded.gameType === gameType ? loaded.predict : null;
  const shownRoom = optimisticRoom && room && optimisticRoom.id === room.id ? optimisticRoom : room;

  function finishMove() {
    movesInFlight.current -= 1;
    setPendingCount(movesInFlight.current);
    if (movesInFlight.current === 0) {
      // The server's room (already applied) takes over from the local copy.
      setOptimisticRoom(null);
    }
  }

  /** Returns true when the move was handled here (shown at once), false if the caller must send it. */
  function submitMove(move: unknown): boolean {
    if (!predict || !shownRoom || mySeat === null || shownRoom.status !== "playing") {
      return false;
    }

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
    movesInFlight.current += 1;
    setPendingCount(movesInFlight.current);

    const generation = queueGeneration.current;
    sendQueue.current = sendQueue.current.then(async () => {
      if (generation !== queueGeneration.current) {
        finishMove();
        return;
      }
      try {
        applyRoomUpdate(await sendMove(move));
      } catch (error) {
        queueGeneration.current += 1;
        setOptimisticRoom(null);
        onError(errorMessage(error));
      }
      finishMove();
    });
    return true;
  }

  return {
    /** The room to draw: the server's room plus this player's moves that are still saving. */
    room: shownRoom,
    submitMove,
    canPredict: predict !== null,
    isSaving: pendingCount > 0,
  };
}
