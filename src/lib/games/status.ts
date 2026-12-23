import type { ChessEndReason } from "./chess";
import type { HiddenFleetState } from "./hiddenFleet";
import type { MafiaState } from "./mafia";
import type { NumberDuelState } from "./numberDuel";
import type { RockPaperScissorsState } from "./rockPaperScissors";
import type { UniquePickState } from "./uniquePick";
import { sheetTotal, type YachtSheet } from "./yachtDice";
import { describeForfeit } from "./forfeit";
import { winnersOf } from "./shared";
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
  // The game-over card below the board names the winner; this line just sets the tone.
  const { result } = room.state;
  if (result.status === "draw" || result.winnerSeat === null || mySeat === null) {
    return { text: "Game over", tone: "neutral" };
  }
  return winnersOf(result).includes(mySeat) ? { text: "Game over 🎉", tone: "good" } : { text: "Game over", tone: "bad" };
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
  if (room.game_type === "mafia") {
    const state = room.state as unknown as MafiaState;
    const left = state.hasActed.filter((acted, seat) => !acted && state.alive[seat]).length;
    const phase = state.phase === "night" ? `🌙 Night ${state.round}` : `☀️ Day ${state.round}`;
    if (mySeat === null) {
      return { text: `${phase}: ${left} still choosing…`, tone: "neutral" };
    }
    if (!state.alive[mySeat]) {
      return { text: `${phase}: you're out, watching 👻`, tone: "neutral" };
    }
    if (!state.hasActed[mySeat]) {
      return { text: state.phase === "night" ? `${phase}: make your secret pick!` : `${phase}: vote!`, tone: "good" };
    }
    return { text: `Waiting for ${left} more ${left === 1 ? "player" : "players"}…`, tone: "waiting" };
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

const CHESS_ENDINGS: Record<ChessEndReason, string> = {
  checkmate: "Checkmate.",
  stalemate: "Stalemate: no legal move, but not in check.",
  "fifty-moves": "50 moves with no capture or pawn move.",
  repetition: "The same position came up three times.",
  material: "Not enough pieces left to checkmate.",
};

function namesWithScores(room: Room, mySeat: Seat | null, scores: number[]): string {
  return scores.map((score, seat) => `${seat === mySeat ? "You" : playerName(room, seat)} ${score}`).join(" · ");
}

/** One line on how a finished game ended (final scores, checkmate…), or null when the board already says it. */
export function describeEnding(room: Room<BaseGameState>, mySeat: Seat | null = null): string | null {
  if (room.status !== "finished") {
    return null;
  }
  const state = room.state as BaseGameState & Record<string, unknown>;
  const { forfeit } = room.state.result;
  if (forfeit) {
    const name = forfeit.seat === mySeat ? "You" : (room.players[forfeit.seat]?.name ?? "Your opponent");
    return describeForfeit(forfeit.kind, name);
  }
  switch (room.game_type) {
    case "chess": {
      const reason = state.endReason as ChessEndReason | null;
      return reason ? CHESS_ENDINGS[reason] : null;
    }
    case "crazy-eights":
      return state.endReason === "blocked"
        ? "Nobody could play and the deck ran out, so the fewest cards won."
        : "Last card played!";
    case "yacht-dice":
      return `Final totals: ${namesWithScores(room, mySeat, (state.sheets as YachtSheet[]).map(sheetTotal))}`;
    case "mafia":
      return state.result && (state.result as { winnerLabel?: string }).winnerLabel === "The town"
        ? "Every Mafia member was found. 🎉"
        : "The Mafia matched the town in number and took over. 🕴️";
    case "hearts":
      return `Final scores (lowest wins): ${namesWithScores(room, mySeat, state.scores as number[])}`;
    default:
      break;
  }
  if (Array.isArray(state.scores) && state.scores.every((score) => typeof score === "number")) {
    return `Final score: ${namesWithScores(room, mySeat, state.scores as number[])}`;
  }
  return null;
}
