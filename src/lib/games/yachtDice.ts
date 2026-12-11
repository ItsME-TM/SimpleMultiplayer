import { rollDie } from "./random";
import { moveFailed, nextSeat, ongoingResult, readStringField, resultFromScores } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

/**
 * Yacht Dice: on your turn roll five dice up to three times, keeping any you like between rolls,
 * then write the result in one empty box of your score sheet. After every box is filled the
 * highest total wins.
 */
export const YACHT_DICE_COUNT = 5;
export const YACHT_ROLLS_PER_TURN = 3;
export const YACHT_UPPER_BONUS_AT = 63;
export const YACHT_UPPER_BONUS = 35;

export const YACHT_CATEGORIES = [
  "ones",
  "twos",
  "threes",
  "fours",
  "fives",
  "sixes",
  "threeKind",
  "fourKind",
  "fullHouse",
  "smallStraight",
  "largeStraight",
  "yacht",
  "chance",
] as const;
export type YachtCategory = (typeof YACHT_CATEGORIES)[number];
export const YACHT_UPPER: YachtCategory[] = ["ones", "twos", "threes", "fours", "fives", "sixes"];

export const YACHT_CATEGORY_LABELS: Record<YachtCategory, { name: string; hint: string }> = {
  ones: { name: "Ones", hint: "Sum of 1s" },
  twos: { name: "Twos", hint: "Sum of 2s" },
  threes: { name: "Threes", hint: "Sum of 3s" },
  fours: { name: "Fours", hint: "Sum of 4s" },
  fives: { name: "Fives", hint: "Sum of 5s" },
  sixes: { name: "Sixes", hint: "Sum of 6s" },
  threeKind: { name: "3 of a kind", hint: "Sum of all dice" },
  fourKind: { name: "4 of a kind", hint: "Sum of all dice" },
  fullHouse: { name: "Full house", hint: "3 + 2 · 25" },
  smallStraight: { name: "Small straight", hint: "4 in a row · 30" },
  largeStraight: { name: "Large straight", hint: "5 in a row · 40" },
  yacht: { name: "Yacht", hint: "5 of a kind · 50" },
  chance: { name: "Chance", hint: "Sum of all dice" },
};

/** One score sheet: points per filled box, null while empty. */
export type YachtSheet = Record<YachtCategory, number | null>;

export interface YachtLastAction {
  seat: Seat;
  category: YachtCategory;
  points: number;
}

export interface YachtDiceState extends BaseGameState {
  sheets: YachtSheet[];
  /** Current dice faces 1-6, or 0 before the first roll of a turn. */
  dice: number[];
  held: boolean[];
  rollsLeft: number;
  turnSeat: Seat;
  lastAction: YachtLastAction | null;
}

export type YachtDiceMove = { action: "roll"; held: boolean[] } | { action: "score"; category: YachtCategory };

type EmptySecret = Record<string, never>;

function counts(dice: number[]): number[] {
  const result = [0, 0, 0, 0, 0, 0, 0];
  dice.forEach((face) => result[face]++);
  return result;
}

function hasRun(dice: number[], length: number): boolean {
  const faces = new Set(dice);
  for (let start = 1; start + length - 1 <= 6; start++) {
    let isRun = true;
    for (let face = start; face < start + length; face++) {
      if (!faces.has(face)) {
        isRun = false;
        break;
      }
    }
    if (isRun) {
      return true;
    }
  }
  return false;
}

/** Points these dice would score in a box. */
export function scoreFor(category: YachtCategory, dice: number[]): number {
  const total = dice.reduce((sum, face) => sum + face, 0);
  const faceCounts = counts(dice);
  const most = Math.max(...faceCounts);
  const upperIndex = YACHT_UPPER.indexOf(category);
  if (upperIndex !== -1) {
    return faceCounts[upperIndex + 1] * (upperIndex + 1);
  }
  switch (category) {
    case "threeKind":
      return most >= 3 ? total : 0;
    case "fourKind":
      return most >= 4 ? total : 0;
    case "fullHouse":
      return faceCounts.includes(3) && faceCounts.includes(2) ? 25 : 0;
    case "smallStraight":
      return hasRun(dice, 4) ? 30 : 0;
    case "largeStraight":
      return hasRun(dice, 5) ? 40 : 0;
    case "yacht":
      return most === 5 ? 50 : 0;
    default:
      return total;
  }
}

export function upperTotal(sheet: YachtSheet): number {
  return YACHT_UPPER.reduce((sum, category) => sum + (sheet[category] ?? 0), 0);
}

export function sheetTotal(sheet: YachtSheet): number {
  const boxes = YACHT_CATEGORIES.reduce((sum, category) => sum + (sheet[category] ?? 0), 0);
  return boxes + (upperTotal(sheet) >= YACHT_UPPER_BONUS_AT ? YACHT_UPPER_BONUS : 0);
}

function emptySheet(): YachtSheet {
  return Object.fromEntries(YACHT_CATEGORIES.map((category) => [category, null])) as YachtSheet;
}

function freshTurn(): Pick<YachtDiceState, "dice" | "held" | "rollsLeft"> {
  return {
    dice: Array(YACHT_DICE_COUNT).fill(0),
    held: Array(YACHT_DICE_COUNT).fill(false),
    rollsLeft: YACHT_ROLLS_PER_TURN,
  };
}

function readHeld(move: unknown): boolean[] | null {
  const value = typeof move === "object" && move !== null ? (move as Record<string, unknown>).held : undefined;
  if (value === undefined) {
    return Array(YACHT_DICE_COUNT).fill(false);
  }
  if (!Array.isArray(value) || value.length !== YACHT_DICE_COUNT || !value.every((item) => typeof item === "boolean")) {
    return null;
  }
  return value as boolean[];
}

export const yachtDiceEngine: GameEngine<YachtDiceState, EmptySecret> = {
  createInitialState(startingSeat, playerCount = 2) {
    return {
      state: {
        sheets: Array.from({ length: playerCount }, emptySheet),
        ...freshTurn(),
        turnSeat: startingSeat,
        lastAction: null,
        startingSeat,
        result: ongoingResult(),
      },
      secret: {},
    };
  },

  applyMove(state, secret, seat, move) {
    if (state.result.status !== "ongoing") {
      return moveFailed("The game is already over.");
    }
    if (state.turnSeat !== seat) {
      return moveFailed("It's not your turn.");
    }
    const action = readStringField(move, "action");

    if (action === "roll") {
      if (state.rollsLeft === 0) {
        return moveFailed("No rolls left. Pick a box to score.");
      }
      const isFirstRoll = state.rollsLeft === YACHT_ROLLS_PER_TURN;
      const held = isFirstRoll ? Array(YACHT_DICE_COUNT).fill(false) : readHeld(move);
      if (!held) {
        return moveFailed("Choose which dice to keep.");
      }
      if (held.every(Boolean)) {
        return moveFailed("You're keeping every die. Let at least one go, or score.");
      }
      const dice = state.dice.map((face, index) => (held[index] ? face : rollDie()));
      return { ok: true, secret, state: { ...state, dice, held, rollsLeft: state.rollsLeft - 1 } };
    }

    if (action === "score") {
      const category = readStringField(move, "category") as YachtCategory | null;
      if (!category || !YACHT_CATEGORIES.includes(category)) {
        return moveFailed("Pick a box on your score sheet.");
      }
      if (state.rollsLeft === YACHT_ROLLS_PER_TURN) {
        return moveFailed("Roll the dice first.");
      }
      if (state.sheets[seat][category] !== null) {
        return moveFailed("That box is already filled.");
      }
      const points = scoreFor(category, state.dice);
      const sheets = state.sheets.map((sheet, index) => (index === seat ? { ...sheet, [category]: points } : sheet));
      const next: YachtDiceState = {
        ...state,
        ...freshTurn(),
        sheets,
        lastAction: { seat, category, points },
        turnSeat: nextSeat(seat, sheets.length),
      };
      const isOver = sheets.every((sheet) => YACHT_CATEGORIES.every((box) => sheet[box] !== null));
      if (isOver) {
        return { ok: true, secret, state: { ...next, result: resultFromScores(sheets.map(sheetTotal)) } };
      }
      return { ok: true, secret, state: next };
    }

    return moveFailed("Roll the dice or pick a box to score.");
  },
};
