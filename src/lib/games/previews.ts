import { readIntegerField, readStringField } from "./shared";
import type { BaseGameState, GameEngine, GameType, MoveOutcome, Seat } from "./types";

/**
 * Instant previews for games whose moves can't be fully predicted on the device (see
 * predictors.ts for the ones that can). These games hide something (cards, picks, gem spots)
 * or roll dice, so the device can't know the whole result of a move. A preview shows the part
 * it does know at once: the card leaves your hand and lands on the table, your pick is locked
 * in, a banked score goes up. The server's answer always replaces the preview, and if the
 * server refuses the move the preview is undone.
 *
 * Moves whose result is entirely hidden (a dice roll, a card draw, a shot at a hidden fleet)
 * have no preview: the board shows the move as "on its way" instead (see `pendingMove` in
 * gameBoardProps.ts).
 *
 * Where the real engine can work out the result from what this player can see, the preview
 * runs the same engine as the server on a stand-in secret: this player's own hand, plus
 * placeholder cards (-1) for everything hidden. Only results that don't depend on the
 * placeholders are used.
 */
export interface MovePreview {
  state: BaseGameState;
  /** This player's own secret view after the move, when the move changes it (e.g. a card leaves the hand). */
  privateView?: unknown;
}

/** `ok: false` means the move is surely not allowed; null means nothing can be shown before the server answers. */
export type PreviewOutcome = { ok: true; preview: MovePreview } | { ok: false; error: string } | null;

export type MovePreviewer = (state: BaseGameState, seat: Seat, move: unknown, privateView: unknown) => PreviewOutcome;

/** Stands in for a card or value this player can't see. */
const HIDDEN = -1;

const NOT_YOUR_TURN = "It's not your turn.";

type AnyEngine = GameEngine<BaseGameState, unknown>;

function runEngine(engine: unknown, state: BaseGameState, secret: unknown, seat: Seat, move: unknown): MoveOutcome<BaseGameState, unknown> {
  return (engine as AnyEngine).applyMove(state, secret, seat, move);
}

function shown<S extends BaseGameState>(state: S, privateView?: unknown): PreviewOutcome {
  return privateView === undefined ? { ok: true, preview: { state } } : { ok: true, preview: { state, privateView } };
}

function replaceAt<T>(items: readonly T[], index: number, value: T): T[] {
  return items.map((item, itemIndex) => (itemIndex === index ? value : item));
}

/** Every seat's hand, with this player's real hand and placeholders for everyone else's. */
function standInHands(handSizes: readonly number[], seat: Seat, myHand: number[]): number[][] {
  return handSizes.map((size, index) => (index === seat ? myHand : Array<number>(size).fill(HIDDEN)));
}

function handOf(privateView: unknown): number[] | null {
  const hand = (privateView as { hand?: unknown } | null)?.hand;
  return Array.isArray(hand) ? (hand as number[]) : null;
}

/**
 * Simultaneous-pick games: locks in this player's pick at once. What everyone picked is only
 * known when the server reveals the round.
 */
function lockInPick(alreadyPickedError: string, privateViewFor?: (move: unknown, privateView: unknown) => unknown): MovePreviewer {
  return (state, seat, move, privateView) => {
    const { hasChosen } = state as BaseGameState & { hasChosen: boolean[] };
    if (hasChosen[seat]) {
      return { ok: false, error: alreadyPickedError };
    }
    const next = { ...state, hasChosen: replaceAt(hasChosen, seat, true) };
    return shown(next, privateViewFor?.(move, privateView));
  };
}

type PreviewerLoader = () => Promise<MovePreviewer>;

function ready(previewer: MovePreviewer): PreviewerLoader {
  return () => Promise.resolve(previewer);
}

const PREVIEWERS: Partial<Record<GameType, PreviewerLoader>> = {
  "rock-paper-scissors": ready(lockInPick("You already picked this round.")),
  "prize-bid": ready(lockInPick("You already played a card this round.")),
  "tug-of-war": ready(lockInPick("You already bid this round.")),
  "unique-pick": ready(
    lockInPick("You already picked this round.", (move) => ({ pick: readIntegerField(move, "pick", 1, Number.MAX_SAFE_INTEGER) })),
  ),

  "number-duel": ready((state, seat, move, privateView) => {
    // A guess needs the other player's hidden number, so only picking your own number is shown.
    if (readStringField(move, "type") !== "pick") {
      return null;
    }
    const duel = state as BaseGameState & { phase: string; hasPicked: boolean[]; turnSeat: Seat | null; startingSeat: Seat };
    if (duel.phase !== "picking" || duel.hasPicked[seat]) {
      return { ok: false, error: "You already picked your number." };
    }
    const hasPicked = replaceAt(duel.hasPicked, seat, true);
    const bothPicked = hasPicked.every(Boolean);
    const next = {
      ...duel,
      hasPicked,
      phase: bothPicked ? "guessing" : duel.phase,
      turnSeat: bothPicked ? duel.startingSeat : null,
    };
    return shown(next, { ...(privateView as object | null), myNumber: readIntegerField(move, "number", 1, Number.MAX_SAFE_INTEGER) });
  }),

  "mafia": ready((state, seat, move, privateView) => {
    const mafia = state as BaseGameState & { hasActed: boolean[]; alive: boolean[] };
    if (!mafia.alive[seat]) {
      return { ok: false, error: "You're out. Watch and see who wins!" };
    }
    if (mafia.hasActed[seat]) {
      return { ok: false, error: "You've already locked in your pick." };
    }
    const target = (move as { target?: unknown } | null)?.target;
    const next = { ...mafia, hasActed: replaceAt(mafia.hasActed, seat, true) };
    return shown(next, privateView ? { ...(privateView as object), myPick: typeof target === "number" ? target : null } : undefined);
  }),

  // Holding banks points the player can already see; a roll waits for the dice.
  "pig": () =>
    import("./pig").then(({ pigEngine }) => (state, seat, move) => {
      if (readStringField(move, "action") !== "hold") {
        return null;
      }
      const outcome = runEngine(pigEngine, state, {}, seat, move);
      return outcome.ok ? shown(outcome.state) : outcome;
    }),

  // Scoring a box uses the dice on the table; a roll waits for the dice.
  "yacht-dice": () =>
    import("./yachtDice").then(({ yachtDiceEngine }) => (state, seat, move) => {
      if (readStringField(move, "action") !== "score") {
        return null;
      }
      const outcome = runEngine(yachtDiceEngine, state, {}, seat, move);
      return outcome.ok ? shown(outcome.state) : outcome;
    }),

  // A bid is public; calling bluff waits for the dice to be shown.
  "bluff-dice": () =>
    import("./bluffDice").then(({ bluffDiceEngine }) => (state, seat, move) => {
      if (readStringField(move, "action") !== "bid") {
        return null;
      }
      const outcome = runEngine(bluffDiceEngine, state, { dice: [[], []] }, seat, move);
      return outcome.ok ? shown(outcome.state) : outcome;
    }),

  // The first card of a pair is face down until the server shows it, but the last
  // failed pair turns back over at once.
  "memory-match": ready((state, seat, move) => {
    const memory = state as BaseGameState & {
      revealed: (number | null)[];
      matchedBy: (Seat | null)[];
      pendingCard: number | null;
      mismatch: number[];
      turnSeat: Seat;
    };
    if (memory.turnSeat !== seat) {
      return { ok: false, error: NOT_YOUR_TURN };
    }
    const card = readIntegerField(move, "card", 0, memory.revealed.length - 1);
    if (card === null || memory.matchedBy[card] !== null || memory.pendingCard === card) {
      return { ok: false, error: "That card is already face up." };
    }
    if (memory.mismatch.length === 0) {
      return null;
    }
    const revealed = memory.revealed.map((face, index) => (memory.mismatch.includes(index) ? null : face));
    return shown({ ...memory, revealed, mismatch: [] });
  }),

  // The letter is used up at once; whether it's in the word waits for the server.
  "word-race": ready((state, seat, move) => {
    const race = state as BaseGameState & { guessed: string[]; turnSeat: Seat };
    if (race.turnSeat !== seat) {
      return { ok: false, error: NOT_YOUR_TURN };
    }
    const letter = readStringField(move, "letter")?.toLowerCase() ?? "";
    if (race.guessed.includes(letter)) {
      return { ok: false, error: "That letter was already guessed." };
    }
    return shown({ ...race, guessed: [...race.guessed, letter] });
  }),

  // Standing hands the turn over (unless the other player is already standing, when the
  // hidden cards decide the winner). Drawing a card waits for the card.
  "twenty-one": ready((state, seat, move) => {
    if (readStringField(move, "action") !== "stand") {
      return null;
    }
    const game = state as BaseGameState & { standing: boolean[]; turnSeat: Seat; lastAction: unknown };
    if (game.turnSeat !== seat) {
      return { ok: false, error: NOT_YOUR_TURN };
    }
    const opponent = seat === 0 ? 1 : 0;
    const standing = replaceAt(game.standing, seat, true);
    const lastAction = { seat, kind: "stand" };
    if (game.standing[opponent]) {
      return shown({ ...game, standing, lastAction });
    }
    return shown({ ...game, standing, lastAction, turnSeat: opponent });
  }),

  "crazy-eights": () =>
    import("./crazyEights").then(({ crazyEightsEngine }) => (state, seat, move, privateView) => {
      const hand = handOf(privateView);
      if (!hand) {
        return null;
      }
      const game = state as BaseGameState & { handSizes: number[]; drawPileSize: number; discardSize: number };
      const secret = {
        hands: standInHands(game.handSizes, seat, hand),
        drawPile: Array<number>(game.drawPileSize).fill(HIDDEN),
        discards: Array<number>(game.discardSize).fill(HIDDEN),
      };
      const outcome = runEngine(crazyEightsEngine, state, secret, seat, move);
      if (!outcome.ok) {
        return outcome;
      }
      // A drawn card is unknown until the server sends the new hand.
      if (readStringField(move, "action") === "draw") {
        return shown(outcome.state);
      }
      return shown(outcome.state, { hand: (outcome.secret as typeof secret).hands[seat] });
    }),

  "card-chain": () =>
    import("./cardChain").then(({ cardChainEngine }) => (state, seat, move, privateView) => {
      const hand = handOf(privateView);
      if (!hand) {
        return null;
      }
      const game = state as BaseGameState & { handSizes: number[] };
      const secret = { hands: standInHands(game.handSizes, seat, hand) };
      const outcome = runEngine(cardChainEngine, state, secret, seat, move);
      return outcome.ok ? shown(outcome.state, { hand: (outcome.secret as typeof secret).hands[seat] }) : outcome;
    }),

  "hearts": () =>
    import("./hearts").then(({ heartsEngine }) => (state, seat, move, privateView) => {
      const hand = handOf(privateView);
      if (!hand) {
        return null;
      }
      const game = state as BaseGameState & { handSizes: number[]; round: number; trick: { seat: Seat; card: number }[] };
      const secret = { hands: standInHands(game.handSizes, seat, hand) };
      const outcome = runEngine(heartsEngine, state, secret, seat, move);
      if (!outcome.ok) {
        return outcome;
      }
      const myHand = hand.filter((held) => held !== readIntegerField(move, "card", 0, 51));
      const nextRound = (outcome.state as typeof game).round !== game.round;
      if (nextRound) {
        // The last card of a round: the new deal is shuffled on the server. Show the card on the table.
        // Nobody's turn until the server says who holds the 2♣ next, so it doesn't flash "your turn".
        const card = readIntegerField(move, "card", 0, 51) as number;
        return shown(
          { ...game, turnSeat: null, trick: [...game.trick, { seat, card }], handSizes: replaceAt(game.handSizes, seat, myHand.length) },
          { hand: myHand },
        );
      }
      return shown(outcome.state, { hand: myHand });
    }),

  // Playing cards face down is public; doubting waits for the cards to be shown.
  "i-doubt-it": () =>
    import("./iDoubtIt").then(({ iDoubtItEngine }) => (state, seat, move, privateView) => {
      const action = readStringField(move, "action");
      if (action === "doubt") {
        return null;
      }
      const game = state as BaseGameState & { handSizes: number[]; pileSize: number };
      const hand = handOf(privateView);
      if (!hand) {
        return null;
      }
      const secret = {
        hands: standInHands(game.handSizes, seat, hand),
        pile: Array<number>(game.pileSize).fill(HIDDEN),
        lastCards: [] as number[],
      };
      const outcome = runEngine(iDoubtItEngine, state, secret, seat, move);
      return outcome.ok ? shown(outcome.state, { hand: (outcome.secret as typeof secret).hands[seat] }) : outcome;
    }),

  // Placing your fleet is shown at once; a shot waits to find out whether it hit.
  "hidden-fleet": () =>
    import("./hiddenFleet").then(({ hiddenFleetEngine }) => (state, seat, move, privateView) => {
      if (readStringField(move, "type") !== "place") {
        return null;
      }
      const outcome = runEngine(hiddenFleetEngine, state, { fleets: [null, null] }, seat, move);
      if (!outcome.ok) {
        return outcome;
      }
      const fleets = (outcome.secret as { fleets: unknown[] }).fleets;
      return shown(outcome.state, { ...(privateView as object | null), myShips: fleets[seat] });
    }),
};

export function canPreviewMoves(gameType: GameType): boolean {
  return gameType in PREVIEWERS;
}

/** Loads the previewer for a game, or resolves to null when it has none. */
export async function loadMovePreviewer(gameType: GameType): Promise<MovePreviewer | null> {
  const load = PREVIEWERS[gameType];
  return load ? load() : null;
}
