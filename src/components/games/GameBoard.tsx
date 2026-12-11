"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { GameType } from "@/lib/games/types";
import type { GameBoardProps } from "./gameBoardProps";

type AnyBoard = ComponentType<GameBoardProps<unknown>>;

function BoardLoading() {
  return <p className="animate-pulse py-10 text-center text-muted">Loading board…</p>;
}

/**
 * Each board is its own chunk: a room only downloads the code for the game being played,
 * instead of all of them.
 */
function lazyBoard<TState>(load: () => Promise<ComponentType<GameBoardProps<TState>>>): AnyBoard {
  return dynamic(() => load() as Promise<AnyBoard>, { loading: BoardLoading });
}

const BOARDS: Record<GameType, AnyBoard> = {
  "tic-tac-toe": lazyBoard(() => import("./TicTacToeBoard").then((m) => m.TicTacToeBoard)),
  "connect-four": lazyBoard(() => import("./ConnectFourBoard").then((m) => m.ConnectFourBoard)),
  "rock-paper-scissors": lazyBoard(() => import("./RockPaperScissorsBoard").then((m) => m.RockPaperScissorsBoard)),
  "dots-and-boxes": lazyBoard(() => import("./DotsAndBoxesBoard").then((m) => m.DotsAndBoxesBoard)),
  "five-in-a-row": lazyBoard(() => import("./FiveInARowBoard").then((m) => m.FiveInARowBoard)),
  "last-stick": lazyBoard(() => import("./LastStickBoard").then((m) => m.LastStickBoard)),
  "number-duel": lazyBoard(() => import("./NumberDuelBoard").then((m) => m.NumberDuelBoard)),
  "memory-match": lazyBoard(() => import("./MemoryMatchBoard").then((m) => m.MemoryMatchBoard)),
  "hidden-fleet": lazyBoard(() => import("./HiddenFleetBoard").then((m) => m.HiddenFleetBoard)),
  "reversi": lazyBoard(() => import("./ReversiBoard").then((m) => m.ReversiBoard)),
  "checkers": lazyBoard(() => import("./CheckersBoard").then((m) => m.CheckersBoard)),
  "mancala": lazyBoard(() => import("./MancalaBoard").then((m) => m.MancalaBoard)),
  "ultimate-tic-tac-toe": lazyBoard(() => import("./UltimateTicTacToeBoard").then((m) => m.UltimateTicTacToeBoard)),
  "hex": lazyBoard(() => import("./HexBoard").then((m) => m.HexBoard)),
  "nine-mens-morris": lazyBoard(() => import("./NineMensMorrisBoard").then((m) => m.NineMensMorrisBoard)),
  "isolation": lazyBoard(() => import("./IsolationBoard").then((m) => m.IsolationBoard)),
  "domineering": lazyBoard(() => import("./DomineeringBoard").then((m) => m.DomineeringBoard)),
  "fox-and-hounds": lazyBoard(() => import("./FoxAndHoundsBoard").then((m) => m.FoxAndHoundsBoard)),
  "chomp": lazyBoard(() => import("./ChompBoard").then((m) => m.ChompBoard)),
  "pig": lazyBoard(() => import("./PigBoard").then((m) => m.PigBoard)),
  "snakes-and-ladders": lazyBoard(() => import("./SnakesAndLaddersBoard").then((m) => m.SnakesAndLaddersBoard)),
  "twenty-one": lazyBoard(() => import("./TwentyOneBoard").then((m) => m.TwentyOneBoard)),
  "gem-hunt": lazyBoard(() => import("./GemHuntBoard").then((m) => m.GemHuntBoard)),
  "tug-of-war": lazyBoard(() => import("./TugOfWarBoard").then((m) => m.TugOfWarBoard)),
  "prize-bid": lazyBoard(() => import("./PrizeBidBoard").then((m) => m.PrizeBidBoard)),
  "color-flood": lazyBoard(() => import("./ColorFloodBoard").then((m) => m.ColorFloodBoard)),
  "sum-to-fifteen": lazyBoard(() => import("./SumToFifteenBoard").then((m) => m.SumToFifteenBoard)),
  "corner-race": lazyBoard(() => import("./CornerRaceBoard").then((m) => m.CornerRaceBoard)),
  "word-race": lazyBoard(() => import("./WordRaceBoard").then((m) => m.WordRaceBoard)),
  "bluff-dice": lazyBoard(() => import("./BluffDiceBoard").then((m) => m.BluffDiceBoard)),
  "land-grab": lazyBoard(() => import("./LandGrabBoard").then((m) => m.LandGrabBoard)),
  "party-line": lazyBoard(() => import("./PartyLineBoard").then((m) => m.PartyLineBoard)),
  "bomb-count": lazyBoard(() => import("./BombCountBoard").then((m) => m.BombCountBoard)),
  "unique-pick": lazyBoard(() => import("./UniquePickBoard").then((m) => m.UniquePickBoard)),
  "card-chain": lazyBoard(() => import("./CardChainBoard").then((m) => m.CardChainBoard)),
  "chess": lazyBoard(() => import("./ChessBoard").then((m) => m.ChessBoard)),
  "yacht-dice": lazyBoard(() => import("./YachtDiceBoard").then((m) => m.YachtDiceBoard)),
  "crazy-eights": lazyBoard(() => import("./CrazyEightsBoard").then((m) => m.CrazyEightsBoard)),
  "hearts": lazyBoard(() => import("./HeartsBoard").then((m) => m.HeartsBoard)),
  "mafia": lazyBoard(() => import("./MafiaBoard").then((m) => m.MafiaBoard)),
  "i-doubt-it": lazyBoard(() => import("./IDoubtItBoard").then((m) => m.IDoubtItBoard)),
  "go-fish": lazyBoard(() => import("./GoFishBoard").then((m) => m.GoFishBoard)),
};

/** Picks the right board component for the room's game. */
export function GameBoard(props: GameBoardProps<unknown>) {
  if (!props.room.game_type) {
    return null;
  }
  const Board = BOARDS[props.room.game_type];
  return <Board {...props} />;
}
