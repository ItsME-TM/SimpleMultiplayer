import type { Seat } from "@/lib/games/types";
import type { Room } from "@/lib/rooms/types";

/** "You" for your own seat, otherwise the player's name. */
export function seatName(room: Room, mySeat: Seat | null, seat: Seat): string {
  return seat === mySeat ? "You" : (room.players[seat]?.name ?? "Opponent");
}

/** True when it is this viewer's turn in a turn-based game. */
export function isMyTurn(room: Room<{ turnSeat: Seat }>, mySeat: Seat | null): boolean {
  return room.status === "playing" && mySeat !== null && room.state.turnSeat === mySeat;
}

/** Pressed feedback for a playable cell: shows at once on touch, before the move is sent. */
export const PRESS_CLASS = "active:scale-90 active:brightness-150 duration-100";

/** Base classes for a square board cell button. */
export function cellButtonClass(canPlay: boolean): string {
  return (
    "relative flex aspect-square select-none items-center justify-center transition " +
    (canPlay ? `cursor-pointer hover:brightness-125 ${PRESS_CLASS}` : "cursor-default")
  );
}

/**
 * A key that changes when the game itself changes (a move), but not when only the room around it
 * does (someone joining to watch, a player's new look). Half-made choices like held dice or picked
 * cards are tied to this, so they survive room updates that aren't moves.
 */
export function gameStateKey(state: object): string {
  return JSON.stringify(state);
}
