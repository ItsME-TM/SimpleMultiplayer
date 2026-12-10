import type { Seat } from "@/lib/games/types";
import type { Room } from "@/lib/rooms/types";

/** Props every game board receives from the room view. */
export interface GameBoardProps<TState> {
  room: Room<TState>;
  /** null when watching as a spectator. */
  mySeat: Seat | null;
  isSending: boolean;
  /** The player's own secret view from the server (e.g. their ships), or null. */
  privateView: unknown;
  onMove: (move: unknown) => void;
}
