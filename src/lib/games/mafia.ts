import { randomInt, shuffle } from "./random";
import { moveFailed, ongoingResult, readIntegerField, readStringField, seatList, teamWinResult } from "./shared";
import type { BaseGameState, GameEngine, GameResult, Seat } from "./types";

/**
 * Mafia: a hidden Mafia team picks someone off every night; the town talks and votes someone out
 * every day. The cast scales with the table:
 *
 *   players  mafia  detective  doctor  villagers
 *     4        1        ✓         -        2
 *     5        1        ✓         ✓        2
 *     6        1        ✓         ✓        3
 *     7        2        ✓         ✓        3
 *     8        2        ✓         ✓        4
 *
 * The server is the narrator. At night EVERY living player taps someone (villagers just pick a
 * hunch), so nobody can tell who has a night power by who is still choosing.
 */
export type MafiaRole = "mafia" | "detective" | "doctor" | "villager";
export type MafiaPhase = "night" | "day";

export const MAFIA_MIN_PLAYERS = 4;
export const MAFIA_MAX_PLAYERS = 8;

export function mafiaCountFor(playerCount: number): number {
  return playerCount >= 7 ? 2 : 1;
}

export function castFor(playerCount: number): MafiaRole[] {
  const roles: MafiaRole[] = Array(mafiaCountFor(playerCount)).fill("mafia");
  roles.push("detective");
  if (playerCount >= 5) {
    roles.push("doctor");
  }
  while (roles.length < playerCount) {
    roles.push("villager");
  }
  return roles;
}

export type MafiaEvent =
  | { kind: "killed"; round: number; seat: Seat; role: MafiaRole }
  | { kind: "quiet-night"; round: number }
  | { kind: "voted-out"; round: number; seat: Seat; role: MafiaRole; votes: MafiaVote[] }
  | { kind: "no-vote-out"; round: number; votes: MafiaVote[] };

/** A day vote per seat: who they voted for, "skip", or null for players who were already out. */
export type MafiaVote = Seat | "skip" | null;

export interface MafiaState extends BaseGameState {
  phase: MafiaPhase;
  round: number;
  alive: boolean[];
  /** Who has locked in a pick this phase (not what they picked). */
  hasActed: boolean[];
  /** Roles of players who are out, shown to everyone. */
  revealedRoles: (MafiaRole | null)[];
  /** How many of each role are in this game, so everyone knows what to look for. */
  cast: Record<MafiaRole, number>;
  /** Newest last. */
  events: MafiaEvent[];
  /** Every role, revealed when the game ends. */
  finalRoles: MafiaRole[] | null;
}

/** Night: `target` is a seat. Day: `target` is a seat or null to skip the vote. */
export interface MafiaMove {
  action: "pick";
  target: Seat | null;
}

/** Pick markers. Stored as plain numbers because the secret is saved as JSON (no undefined). */
const NOT_PICKED = -1;
const SKIPPED = -2;

interface MafiaSecret {
  roles: MafiaRole[];
  /** This phase's picks per seat (night actions or day votes): a seat, NOT_PICKED or SKIPPED. */
  picks: number[];
  /** The detective's findings: seat -> is mafia. */
  investigations: { round: number; seat: Seat; isMafia: boolean }[];
}

export interface MafiaPrivateView {
  role: MafiaRole;
  /** Fellow Mafia (Mafia only). */
  partners: Seat[];
  /** Detective only. */
  investigations: { round: number; seat: Seat; isMafia: boolean }[];
  /** This phase's own pick (null = skipped, undefined = none yet), and the other Mafia's picks (Mafia only). */
  myPick?: Seat | null;
  partnerPicks: { seat: Seat; target?: Seat | null }[];
}

function countRoles(roles: MafiaRole[]): Record<MafiaRole, number> {
  const counts: Record<MafiaRole, number> = { mafia: 0, detective: 0, doctor: 0, villager: 0 };
  roles.forEach((role) => counts[role]++);
  return counts;
}

/** Town wins when no Mafia are left; the Mafia win once they match the rest in number. */
function checkWinner(alive: boolean[], roles: MafiaRole[]): GameResult | null {
  const living = seatList(roles.length).filter((seat) => alive[seat]);
  const mafiaAlive = living.filter((seat) => roles[seat] === "mafia").length;
  const townAlive = living.length - mafiaAlive;
  const mafiaSeats = seatList(roles.length).filter((seat) => roles[seat] === "mafia");
  const townSeats = seatList(roles.length).filter((seat) => roles[seat] !== "mafia");
  if (mafiaAlive === 0) {
    return teamWinResult(townSeats, "The town");
  }
  if (mafiaAlive >= townAlive) {
    return teamWinResult(mafiaSeats, "The Mafia");
  }
  return null;
}

/** Turns a stored pick into what players see: a seat, null for a skip, undefined for no pick yet. */
function shownPick(pick: number): Seat | null | undefined {
  if (pick === NOT_PICKED) {
    return undefined;
  }
  return pick === SKIPPED ? null : pick;
}

/** The seat with the most votes, or null when the top is tied, a skip leads, or nobody voted. */
function topVoted(votes: number[]): Seat | null {
  const tally = new Map<number, number>();
  votes.forEach((vote) => {
    if (vote !== NOT_PICKED) {
      tally.set(vote, (tally.get(vote) ?? 0) + 1);
    }
  });
  let best: number | null = null;
  let bestCount = 0;
  let isTied = false;
  tally.forEach((count, target) => {
    if (count > bestCount) {
      best = target;
      bestCount = count;
      isTied = false;
    } else if (count === bestCount) {
      isTied = true;
    }
  });
  return isTied || best === null || best === SKIPPED ? null : best;
}

function resolveNight(state: MafiaState, secret: MafiaSecret): { state: MafiaState; secret: MafiaSecret } {
  const { roles, picks } = secret;
  const seats = seatList(roles.length);
  const livingMafia = seats.filter((seat) => state.alive[seat] && roles[seat] === "mafia");
  // Mafia agree by majority; if they split evenly, one of their picks is drawn at random.
  const mafiaPicks = livingMafia.map((seat) => picks[seat]).filter((pick) => pick >= 0);
  let victim = topVoted(mafiaPicks);
  if (victim === null && mafiaPicks.length > 0) {
    victim = mafiaPicks[randomInt(mafiaPicks.length)];
  }
  const doctor = seats.find((seat) => state.alive[seat] && roles[seat] === "doctor");
  const saved = doctor !== undefined ? picks[doctor] : NOT_PICKED;
  const detective = seats.find((seat) => state.alive[seat] && roles[seat] === "detective");
  const investigated = detective !== undefined ? picks[detective] : NOT_PICKED;

  const investigations =
    investigated >= 0
      ? [...secret.investigations, { round: state.round, seat: investigated, isMafia: roles[investigated] === "mafia" }]
      : secret.investigations;

  const alive = [...state.alive];
  const revealedRoles = [...state.revealedRoles];
  let event: MafiaEvent = { kind: "quiet-night", round: state.round };
  if (victim !== null && victim !== saved) {
    alive[victim] = false;
    revealedRoles[victim] = roles[victim];
    event = { kind: "killed", round: state.round, seat: victim, role: roles[victim] };
  }

  const next: MafiaState = {
    ...state,
    alive,
    revealedRoles,
    phase: "day",
    hasActed: alive.map(() => false),
    events: [...state.events, event],
  };
  return { state: next, secret: { roles, picks: roles.map(() => NOT_PICKED), investigations } };
}

function resolveDay(state: MafiaState, secret: MafiaSecret): { state: MafiaState; secret: MafiaSecret } {
  const { roles, picks } = secret;
  const votes: MafiaVote[] = picks.map((pick, seat) => {
    if (!state.alive[seat]) {
      return null;
    }
    return pick === SKIPPED ? "skip" : pick;
  });
  const livingVotes = picks.filter((_, seat) => state.alive[seat]);
  const chosen = topVoted(livingVotes);

  const alive = [...state.alive];
  const revealedRoles = [...state.revealedRoles];
  let event: MafiaEvent = { kind: "no-vote-out", round: state.round, votes };
  if (chosen !== null) {
    alive[chosen] = false;
    revealedRoles[chosen] = roles[chosen];
    event = { kind: "voted-out", round: state.round, seat: chosen, role: roles[chosen], votes };
  }
  const next: MafiaState = {
    ...state,
    alive,
    revealedRoles,
    phase: "night",
    round: state.round + 1,
    hasActed: alive.map(() => false),
    events: [...state.events, event],
  };
  return { state: next, secret: { ...secret, picks: roles.map(() => NOT_PICKED) } };
}

function readTarget(move: unknown, playerCount: number): Seat | null | undefined {
  if (typeof move !== "object" || move === null || !("target" in move)) {
    return undefined;
  }
  if ((move as { target: unknown }).target === null) {
    return null;
  }
  return readIntegerField(move, "target", 0, playerCount - 1) ?? undefined;
}

export const mafiaEngine: GameEngine<MafiaState, MafiaSecret> = {
  createInitialState(startingSeat, playerCount = MAFIA_MIN_PLAYERS) {
    const roles = shuffle(castFor(playerCount));
    return {
      state: {
        phase: "night",
        round: 1,
        alive: roles.map(() => true),
        hasActed: roles.map(() => false),
        revealedRoles: roles.map(() => null),
        cast: countRoles(roles),
        events: [],
        finalRoles: null,
        startingSeat,
        result: ongoingResult(),
      },
      secret: { roles, picks: roles.map(() => NOT_PICKED), investigations: [] },
    };
  },

  applyMove(state, secret, seat, move) {
    if (state.result.status !== "ongoing") {
      return moveFailed("The game is already over.");
    }
    if (readStringField(move, "action") !== "pick") {
      return moveFailed("Pick a player.");
    }
    if (!state.alive[seat]) {
      return moveFailed("You're out. Watch and see who wins!");
    }
    if (state.hasActed[seat]) {
      return moveFailed("You've already locked in your pick.");
    }
    const playerCount = state.alive.length;
    const target = readTarget(move, playerCount);
    if (target === undefined) {
      return moveFailed("Pick a player.");
    }
    const role = secret.roles[seat];

    if (state.phase === "night") {
      if (target === null || !state.alive[target]) {
        return moveFailed("Pick a living player.");
      }
      if (role === "mafia" && secret.roles[target] === "mafia") {
        return moveFailed("Pick someone outside the Mafia.");
      }
      if (role === "detective" && target === seat) {
        return moveFailed("Investigate someone else.");
      }
      if (role === "villager" && target === seat) {
        return moveFailed("Pick someone you suspect.");
      }
    } else if (target !== null && (!state.alive[target] || target === seat)) {
      return moveFailed("Vote for another living player, or skip.");
    }

    const picks = [...secret.picks];
    picks[seat] = target === null ? SKIPPED : target;
    const hasActed = [...state.hasActed];
    hasActed[seat] = true;
    let next = { state: { ...state, hasActed }, secret: { ...secret, picks } };

    const everyoneDone = hasActed.every((acted, index) => acted || !state.alive[index]);
    if (!everyoneDone) {
      return { ok: true, ...next };
    }
    next = state.phase === "night" ? resolveNight(next.state, next.secret) : resolveDay(next.state, next.secret);
    const winner = checkWinner(next.state.alive, secret.roles);
    if (winner) {
      return { ok: true, secret: next.secret, state: { ...next.state, finalRoles: secret.roles, result: winner } };
    }
    return { ok: true, ...next };
  },

  getPrivateView(secret, seat): MafiaPrivateView {
    const role = secret.roles[seat] ?? "villager";
    const partners =
      role === "mafia" ? secret.roles.flatMap((other, index) => (other === "mafia" && index !== seat ? [index] : [])) : [];
    return {
      role,
      partners,
      investigations: role === "detective" ? secret.investigations : [],
      myPick: shownPick(secret.picks[seat] ?? NOT_PICKED),
      partnerPicks: partners.map((partner) => ({ seat: partner, target: shownPick(secret.picks[partner]) })),
    };
  },
};
