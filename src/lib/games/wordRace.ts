import { randomInt } from "./random";
import { drawResult, moveFailed, ongoingResult, otherSeat, readStringField, winResult } from "./shared";
import type { BaseGameState, GameEngine, GameResult, Seat } from "./types";

const WORDS = [
  "balloon", "pancake", "volcano", "giraffe", "rainbow", "pirate", "rocket", "jungle", "dolphin", "castle",
  "blanket", "cactus", "dragon", "lantern", "meadow", "noodle", "orchard", "penguin", "puzzle", "quilt",
  "rabbit", "saddle", "teapot", "umbrella", "violin", "walrus", "yogurt", "zipper", "anchor", "bicycle",
  "camera", "dentist", "engine", "falcon", "garden", "hammock", "island", "jacket", "kitten", "ladder",
  "magnet", "napkin", "octopus", "parrot", "pumpkin", "riddle", "sandwich", "tornado", "unicorn", "vampire",
  "whistle", "airport", "biscuit", "candle", "dinosaur", "eclipse", "feather", "galaxy", "harbor", "iceberg",
  "jigsaw", "koala", "lemonade", "mermaid", "nugget", "oyster", "pajamas", "quarter", "rooster", "snowman",
  "trumpet", "village", "waffle", "wizard", "acorn", "backpack", "carousel", "donkey", "elephant", "fireworks",
  "glacier", "hedgehog", "igloo", "juggler", "kangaroo", "lobster", "marble", "nectar", "outlaw", "pickle",
  "raccoon", "scooter", "tadpole", "trophy", "velvet", "wagon", "blizzard", "compass", "goblin", "hurricane",
];

const ALPHABET = "abcdefghijklmnopqrstuvwxyz";

export interface WordRaceGuess {
  seat: Seat;
  letter: string;
  hits: number;
}

/**
 * Players take turns guessing letters of a hidden word.
 * A right letter scores one point per time it appears and the guesser goes again.
 * When the word is complete, the higher score wins.
 */
export interface WordRaceState extends BaseGameState {
  /** One entry per letter: the letter once revealed, otherwise null. */
  revealed: (string | null)[];
  guessed: string[];
  scores: [number, number];
  turnSeat: Seat;
  lastGuess: WordRaceGuess | null;
}

export interface WordRaceSecret {
  word: string;
}

export interface WordRaceMove {
  letter: string;
}

function finalResult(scores: [number, number]): GameResult {
  if (scores[0] === scores[1]) {
    return drawResult();
  }
  return winResult(scores[0] > scores[1] ? 0 : 1);
}

export const wordRaceEngine: GameEngine<WordRaceState, WordRaceSecret> = {
  createInitialState(startingSeat) {
    const word = WORDS[randomInt(WORDS.length)];
    return {
      state: {
        revealed: Array<string | null>(word.length).fill(null),
        guessed: [],
        scores: [0, 0],
        turnSeat: startingSeat,
        startingSeat,
        lastGuess: null,
        result: ongoingResult(),
      },
      secret: { word },
    };
  },

  applyMove(state, secret, seat, move) {
    if (state.result.status !== "ongoing") {
      return moveFailed("The game is already over.");
    }
    if (state.turnSeat !== seat) {
      return moveFailed("It's not your turn.");
    }
    const letter = readStringField(move, "letter")?.toLowerCase() ?? "";
    if (letter.length !== 1 || !ALPHABET.includes(letter)) {
      return moveFailed("Guess a single letter.");
    }
    if (state.guessed.includes(letter)) {
      return moveFailed("That letter was already guessed.");
    }

    const revealed = [...state.revealed];
    let hits = 0;
    for (let index = 0; index < secret.word.length; index++) {
      if (secret.word[index] === letter) {
        revealed[index] = letter;
        hits += 1;
      }
    }
    const scores: [number, number] = [...state.scores];
    scores[seat] += hits;
    const next = {
      ...state,
      revealed,
      scores,
      guessed: [...state.guessed, letter],
      lastGuess: { seat, letter, hits },
      turnSeat: hits > 0 ? seat : otherSeat(seat),
    };

    if (revealed.every((shown) => shown !== null)) {
      return { ok: true, secret, state: { ...next, result: finalResult(scores) } };
    }
    return { ok: true, secret, state: next };
  },
};
