import { moveFailed, ongoingResult, otherSeat, readIntegerField, readStringField, winResult } from "./shared";
import type { BaseGameState, GameEngine, Seat } from "./types";

export const FLEET_GRID_SIZE = 8;
export const FLEET_CELL_COUNT = FLEET_GRID_SIZE * FLEET_GRID_SIZE;
/** Length of every ship in a fleet. */
export const FLEET_SHIP_LENGTHS = [4, 3, 3, 2] as const;

export type FleetPhase = "placing" | "battle";
export type ShotMark = "hit" | "miss" | null;

/** How a player describes one ship when placing: its top-left cell, length and direction. */
export interface ShipPlacement {
  row: number;
  column: number;
  length: number;
  vertical: boolean;
}

/** A ship as stored: the flat cell indexes it covers (index = row * GRID_SIZE + column). */
export type ShipCells = number[];

export interface HiddenFleetState extends BaseGameState {
  phase: FleetPhase;
  ready: [boolean, boolean];
  /** null while players are still placing ships. */
  turnSeat: Seat | null;
  /** shots[seat] = every shot that seat fired at the OTHER player's waters. */
  shots: [ShotMark[], ShotMark[]];
  /** sunk[seat] = enemy ships that seat has sunk (shown in full once sunk). */
  sunk: [ShipCells[], ShipCells[]];
  lastShot: { seat: Seat; cell: number } | null;
  /** Both fleets, filled in only when the game is over. */
  revealedFleets: [ShipCells[], ShipCells[]] | null;
}

export interface HiddenFleetSecret {
  fleets: [ShipCells[] | null, ShipCells[] | null];
}

export type HiddenFleetMove = { type: "place"; ships: ShipPlacement[] } | { type: "fire"; cell: number };

export interface HiddenFleetPrivateView {
  myShips: ShipCells[] | null;
}

/** Cells a placed ship covers, or null if it does not fit on the grid. */
export function shipCells(ship: ShipPlacement): ShipCells | null {
  const cells: ShipCells = [];
  for (let step = 0; step < ship.length; step++) {
    const row = ship.row + (ship.vertical ? step : 0);
    const column = ship.column + (ship.vertical ? 0 : step);
    if (row < 0 || row >= FLEET_GRID_SIZE || column < 0 || column >= FLEET_GRID_SIZE) {
      return null;
    }
    cells.push(row * FLEET_GRID_SIZE + column);
  }
  return cells;
}

/** A random legal fleet. Used by the board's "Shuffle" button. */
export function randomFleet(): ShipPlacement[] {
  for (;;) {
    const taken = new Set<number>();
    const ships: ShipPlacement[] = [];

    for (const length of FLEET_SHIP_LENGTHS) {
      for (let attempt = 0; attempt < 100; attempt++) {
        const ship: ShipPlacement = {
          row: Math.floor(Math.random() * FLEET_GRID_SIZE),
          column: Math.floor(Math.random() * FLEET_GRID_SIZE),
          length,
          vertical: Math.random() < 0.5,
        };
        const cells = shipCells(ship);
        if (cells && cells.every((cell) => !taken.has(cell))) {
          cells.forEach((cell) => taken.add(cell));
          ships.push(ship);
          break;
        }
      }
    }

    if (ships.length === FLEET_SHIP_LENGTHS.length) {
      return ships;
    }
  }
}

/** Checks an untrusted placement and turns it into ship cells, or returns an error message. */
function parseFleet(rawShips: unknown): ShipCells[] | string {
  if (!Array.isArray(rawShips) || rawShips.length !== FLEET_SHIP_LENGTHS.length) {
    return `Place exactly ${FLEET_SHIP_LENGTHS.length} ships.`;
  }

  const fleet: ShipCells[] = [];
  const taken = new Set<number>();
  for (const rawShip of rawShips) {
    const row = readIntegerField(rawShip, "row", 0, FLEET_GRID_SIZE - 1);
    const column = readIntegerField(rawShip, "column", 0, FLEET_GRID_SIZE - 1);
    const length = readIntegerField(rawShip, "length", 1, FLEET_GRID_SIZE);
    const vertical = (rawShip as Record<string, unknown> | null)?.vertical;
    if (row === null || column === null || length === null || typeof vertical !== "boolean") {
      return "Invalid ship.";
    }

    const cells = shipCells({ row, column, length, vertical });
    if (!cells) {
      return "A ship sticks out of the grid.";
    }
    if (cells.some((cell) => taken.has(cell))) {
      return "Ships can't overlap.";
    }
    cells.forEach((cell) => taken.add(cell));
    fleet.push(cells);
  }

  const lengths = fleet.map((ship) => ship.length).sort();
  const expected = [...FLEET_SHIP_LENGTHS].sort();
  if (lengths.some((length, index) => length !== expected[index])) {
    return `Your fleet must have ships of length ${FLEET_SHIP_LENGTHS.join(", ")}.`;
  }
  return fleet;
}

function applyPlace(state: HiddenFleetState, secret: HiddenFleetSecret, seat: Seat, move: unknown) {
  if (state.phase !== "placing") {
    return moveFailed("The battle has already started.");
  }
  if (state.ready[seat]) {
    return moveFailed("Your fleet is already placed.");
  }

  const fleet = parseFleet((move as Record<string, unknown>).ships);
  if (typeof fleet === "string") {
    return moveFailed(fleet);
  }

  const fleets: HiddenFleetSecret["fleets"] = [...secret.fleets];
  fleets[seat] = fleet;
  const ready: [boolean, boolean] = [...state.ready];
  ready[seat] = true;
  const bothReady = ready[0] && ready[1];

  return {
    ok: true as const,
    secret: { fleets },
    state: {
      ...state,
      ready,
      phase: bothReady ? ("battle" as const) : state.phase,
      turnSeat: bothReady ? state.startingSeat : null,
    },
  };
}

function applyFire(state: HiddenFleetState, secret: HiddenFleetSecret, seat: Seat, move: unknown) {
  if (state.phase !== "battle") {
    return moveFailed("Wait until both fleets are placed.");
  }
  if (state.turnSeat !== seat) {
    return moveFailed("It's not your turn.");
  }

  const cell = readIntegerField(move, "cell", 0, FLEET_CELL_COUNT - 1);
  if (cell === null) {
    return moveFailed("Invalid target.");
  }
  if (state.shots[seat][cell] !== null) {
    return moveFailed("You already fired there.");
  }

  const myFleet = secret.fleets[seat];
  const enemyFleet = secret.fleets[otherSeat(seat)];
  if (!myFleet || !enemyFleet) {
    return moveFailed("Fleets are missing. Start a rematch.");
  }

  const myShots = [...state.shots[seat]];
  const hitShip = enemyFleet.find((ship) => ship.includes(cell));
  myShots[cell] = hitShip ? "hit" : "miss";

  const shots: HiddenFleetState["shots"] = [...state.shots];
  shots[seat] = myShots;
  const sunk: HiddenFleetState["sunk"] = [...state.sunk];
  if (hitShip && hitShip.every((shipCell) => myShots[shipCell] === "hit")) {
    sunk[seat] = [...sunk[seat], hitShip];
  }

  const nextState: HiddenFleetState = { ...state, shots, sunk, lastShot: { seat, cell } };
  const fleetDestroyed = sunk[seat].length === enemyFleet.length;
  if (fleetDestroyed) {
    const revealedFleets: [ShipCells[], ShipCells[]] = seat === 0 ? [myFleet, enemyFleet] : [enemyFleet, myFleet];
    return { ok: true as const, secret, state: { ...nextState, revealedFleets, result: winResult(seat) } };
  }
  // A hit earns another shot; the turn passes only on a miss.
  const turnSeat = hitShip ? seat : otherSeat(seat);
  return { ok: true as const, secret, state: { ...nextState, turnSeat } };
}

/** Hide a fleet, then fire at the other player's grid. A hit fires again; a miss passes the turn. Sink every ship to win. */
export const hiddenFleetEngine: GameEngine<HiddenFleetState, HiddenFleetSecret> = {
  createInitialState(startingSeat) {
    const emptyShots = () => Array<ShotMark>(FLEET_CELL_COUNT).fill(null);
    return {
      state: {
        phase: "placing",
        ready: [false, false],
        turnSeat: null,
        shots: [emptyShots(), emptyShots()],
        sunk: [[], []],
        lastShot: null,
        revealedFleets: null,
        startingSeat,
        result: ongoingResult(),
      },
      secret: { fleets: [null, null] },
    };
  },

  applyMove(state, secret, seat, move) {
    if (state.result.status !== "ongoing") {
      return moveFailed("The game is already over.");
    }
    const type = readStringField(move, "type");
    if (type === "place") {
      return applyPlace(state, secret, seat, move);
    }
    if (type === "fire") {
      return applyFire(state, secret, seat, move);
    }
    return moveFailed("Unknown move.");
  },

  getPrivateView(secret, seat): HiddenFleetPrivateView {
    return { myShips: secret.fleets[seat] };
  },
};
