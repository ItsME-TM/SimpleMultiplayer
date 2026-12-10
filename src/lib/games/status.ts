import type { RockPaperScissorsState } from "./rockPaperScissors";
import type { BaseGameState, Seat } from "./types";
import type { Room } from "@/lib/rooms/types";

export type StatusTone = "neutral" | "good" | "bad" | "waiting";

export interface StatusMessage {
  text: string;
  tone: StatusTone;
}

function playerName(room: Room, seat: Seat): string {
  return room.players[seat]?.name ?? "Opponent";
}

function hasTurnSeat(state: BaseGameState): state is BaseGameState & { turnSeat: Seat } {
  return "turnSeat" in state;
}

function finishedMessage(room: Room<BaseGameState>, mySeat: Seat | null): StatusMessage {
  const { result } = room.state;
  if (result.status === "draw" || result.winnerSeat === null) {
    return { text: "It's a draw! 🤝", tone: "neutral" };
  }
  if (mySeat === null) {
    return { text: `${playerName(room, result.winnerSeat)} wins! 🏆`, tone: "neutral" };
  }
  if (result.winnerSeat === mySeat) {
    return { text: "You win! 🎉", tone: "good" };
  }
  return { text: `${playerName(room, result.winnerSeat)} wins this time.`, tone: "bad" };
}

function rockPaperScissorsMessage(room: Room<RockPaperScissorsState>, mySeat: Seat | null): StatusMessage {
  const { hasChosen, round } = room.state;
  if (mySeat === null) {
    return { text: `Round ${round}: players are picking…`, tone: "neutral" };
  }

  const opponentSeat: Seat = mySeat === 0 ? 1 : 0;
  if (!hasChosen[mySeat]) {
    return { text: `Round ${round}: make your secret pick!`, tone: "good" };
  }
  return { text: `Waiting for ${playerName(room, opponentSeat)} to pick…`, tone: "waiting" };
}

/** One-line status shown above every game board. */
export function getStatusMessage(room: Room<BaseGameState>, mySeat: Seat | null): StatusMessage {
  if (room.status === "waiting") {
    return { text: "Waiting for a friend to join…", tone: "waiting" };
  }
  if (room.status === "finished") {
    return finishedMessage(room, mySeat);
  }
  if (room.game_type === "rock-paper-scissors") {
    return rockPaperScissorsMessage(room as Room<RockPaperScissorsState>, mySeat);
  }
  if (!hasTurnSeat(room.state)) {
    return { text: "Game in progress", tone: "neutral" };
  }

  const turnSeat = room.state.turnSeat;
  if (turnSeat === mySeat) {
    return { text: "Your turn!", tone: "good" };
  }
  return { text: `${playerName(room, turnSeat)}'s turn…`, tone: "waiting" };
}
