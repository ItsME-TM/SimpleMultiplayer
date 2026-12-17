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
  /**
   * The player's own move that is still on its way to the server, when only the server can
   * tell its result (a dice roll, a card turning over). Boards show it as happening, e.g. dice
   * tumbling. null when nothing is on its way.
   */
  pendingMove?: unknown;
  /**
   * Whose side of the board faces the screen's bottom, for boards that turn to the viewer.
   * Defaults to `mySeat`. Offline play on one phone sets it so the board stays still between turns.
   */
  viewSeat?: Seat | null;
}
