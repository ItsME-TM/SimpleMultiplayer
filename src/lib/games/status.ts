import type { HiddenFleetState } from "./hiddenFleet";
import type { NumberDuelState } from "./numberDuel";
import type { RockPaperScissorsState } from "./rockPaperScissors";
import type { UniquePickState } from "./uniquePick";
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
  return "turnSeat" in state && (state as { turnSeat: unknown }).turnSeat !== null;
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

/** Games where both players secretly choose each round (Rock Paper Scissors, Tug of War, Prize Bid). */
type SecretRoundState = Pick<RockPaperScissorsState, "hasChosen" | "round">;

const SECRET_ROUND_GAMES = new Set<string | null>(["rock-paper-scissors", "tug-of-war", "prize-bid"]);

function secretRoundMessage(room: Room<SecretRoundState>, mySeat: Seat | null): StatusMessage {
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

/** Status while both players do something secret at the same time (pick a number, hide ships). */
function setupMessage(room: Room, mySeat: Seat | null, isDone: boolean[], action: string): StatusMessage {
  if (mySeat === null) {
    return { text: `Players are getting ready…`, tone: "neutral" };
  }
  if (!isDone[mySeat]) {
    return { text: `${action}!`, tone: "good" };
  }
  const opponentSeat: Seat = mySeat === 0 ? 1 : 0;
  return { text: `Waiting for ${playerName(room, opponentSeat)}…`, tone: "waiting" };
}

/** Status while every player picks in secret at once (party games with any number of seats). */
function everyonePicksMessage(room: Room, mySeat: Seat | null, hasChosen: boolean[], round: number): StatusMessage {
  const left = hasChosen.filter((chosen) => !chosen).length;
  if (mySeat === null) {
    return { text: `Round ${round}: ${left} still picking…`, tone: "neutral" };
  }
  if (!hasChosen[mySeat]) {
    return { text: `Round ${round}: make your secret pick!`, tone: "good" };
  }
  return { text: `Waiting for ${left} more ${left === 1 ? "player" : "players"}…`, tone: "waiting" };
}

/** One-line status shown above every game board. */
export function getStatusMessage(room: Room<BaseGameState>, mySeat: Seat | null): StatusMessage {
  if (room.status === "lobby") {
    return { text: "Pick a game to play together", tone: "neutral" };
  }
  if (room.status === "waiting") {
    return { text: room.players.length > 1 ? "Waiting for more friends to join…" : "Waiting for a friend to join…", tone: "waiting" };
  }
  if (room.status === "finished") {
    return finishedMessage(room, mySeat);
  }
  if (SECRET_ROUND_GAMES.has(room.game_type)) {
    return secretRoundMessage(room as unknown as Room<SecretRoundState>, mySeat);
  }
  if (room.game_type === "unique-pick") {
    const state = room.state as UniquePickState;
    return everyonePicksMessage(room, mySeat, state.hasChosen, state.round);
  }
  if (room.game_type === "number-duel") {
    const state = room.state as NumberDuelState;
    if (state.phase === "picking") {
      return setupMessage(room, mySeat, state.hasPicked, "Pick your secret number");
    }
  }
  if (room.game_type === "hidden-fleet") {
    const state = room.state as HiddenFleetState;
    if (state.phase === "placing") {
      return setupMessage(room, mySeat, state.ready, "Hide your fleet");
    }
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
