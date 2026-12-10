import { moveFailed, ongoingResult, otherSeat, readIntegerField, resultFromScores } from "./shared";
import { shuffle } from "./random";
import type { BaseGameState, GameEngine, Seat } from "./types";

export const MEMORY_PAIR_COUNT = 8;
export const MEMORY_CARD_COUNT = MEMORY_PAIR_COUNT * 2;
export const MEMORY_COLUMNS = 4;

/** Picture on each face id. Kept here so the board and engine agree on the pair count. */
export const MEMORY_FACES = ["🍎", "🚀", "🐙", "🎸", "🌵", "🍩", "⚽", "🦊"] as const;

/** Public state: only cards that are face up show their face id. */
export interface MemoryMatchState extends BaseGameState {
  /** Face id of every card that is face up right now, null = face down. */
  revealed: (number | null)[];
  /** Who matched each card (null = still in play). */
  matchedBy: (Seat | null)[];
  /** The first card flipped this turn, waiting for its partner. */
  pendingCard: number | null;
  /** The two cards of the last failed try: shown until the next flip so both players can see them. */
  mismatch: number[];
  scores: [number, number];
  turnSeat: Seat;
}

/** Private state: where every face is. */
export interface MemoryMatchSecret {
  faces: number[];
}

export interface MemoryMatchMove {
  card: number;
}

function dealFaces(): number[] {
  const pairs = Array.from({ length: MEMORY_PAIR_COUNT }, (_, faceId) => [faceId, faceId]).flat();
  return shuffle(pairs);
}

/** Flip two cards a turn. A pair stays yours and you go again; most pairs wins. */
export const memoryMatchEngine: GameEngine<MemoryMatchState, MemoryMatchSecret> = {
  createInitialState(startingSeat) {
    return {
      state: {
        revealed: Array<number | null>(MEMORY_CARD_COUNT).fill(null),
        matchedBy: Array<Seat | null>(MEMORY_CARD_COUNT).fill(null),
        pendingCard: null,
        mismatch: [],
        scores: [0, 0],
        turnSeat: startingSeat,
        startingSeat,
        result: ongoingResult(),
      },
      secret: { faces: dealFaces() },
    };
  },

  applyMove(state, secret, seat, move) {
    if (state.result.status !== "ongoing") {
      return moveFailed("The game is already over.");
    }
    if (state.turnSeat !== seat) {
      return moveFailed("It's not your turn.");
    }

    const card = readIntegerField(move, "card", 0, MEMORY_CARD_COUNT - 1);
    if (card === null) {
      return moveFailed("Invalid card.");
    }
    if (state.matchedBy[card] !== null || state.pendingCard === card) {
      return moveFailed("That card is already face up.");
    }

    // Turn the last failed try face down again.
    const revealed = [...state.revealed];
    for (const shownCard of state.mismatch) {
      revealed[shownCard] = null;
    }
    revealed[card] = secret.faces[card];

    if (state.pendingCard === null) {
      return { ok: true, secret, state: { ...state, revealed, mismatch: [], pendingCard: card } };
    }

    const firstCard = state.pendingCard;
    const isPair = secret.faces[firstCard] === secret.faces[card];
    if (!isPair) {
      return {
        ok: true,
        secret,
        state: {
          ...state,
          revealed,
          pendingCard: null,
          mismatch: [firstCard, card],
          turnSeat: otherSeat(seat),
        },
      };
    }

    const matchedBy = [...state.matchedBy];
    matchedBy[firstCard] = seat;
    matchedBy[card] = seat;
    const scores: [number, number] = [...state.scores];
    scores[seat] += 1;
    const allMatched = matchedBy.every((owner) => owner !== null);

    return {
      ok: true,
      secret,
      state: {
        ...state,
        revealed,
        matchedBy,
        scores,
        pendingCard: null,
        mismatch: [],
        result: allMatched ? resultFromScores(scores) : state.result,
      },
    };
  },
};
