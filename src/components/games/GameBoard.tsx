"use client";

import type { ConnectFourState } from "@/lib/games/connectFour";
import type { DotsAndBoxesState } from "@/lib/games/dotsAndBoxes";
import type { FiveInARowState } from "@/lib/games/fiveInARow";
import type { HiddenFleetState } from "@/lib/games/hiddenFleet";
import type { LastStickState } from "@/lib/games/lastStick";
import type { MemoryMatchState } from "@/lib/games/memoryMatch";
import type { NumberDuelState } from "@/lib/games/numberDuel";
import type { RockPaperScissorsState } from "@/lib/games/rockPaperScissors";
import type { TicTacToeState } from "@/lib/games/ticTacToe";
import type { ReversiState } from "@/lib/games/reversi";
import type { CheckersState } from "@/lib/games/checkers";
import type { MancalaState } from "@/lib/games/mancala";
import type { UltimateTicTacToeState } from "@/lib/games/ultimateTicTacToe";
import type { HexState } from "@/lib/games/hex";
import type { NineMensMorrisState } from "@/lib/games/nineMensMorris";
import type { IsolationState } from "@/lib/games/isolation";
import type { DomineeringState } from "@/lib/games/domineering";
import type { FoxAndHoundsState } from "@/lib/games/foxAndHounds";
import type { ChompState } from "@/lib/games/chomp";
import type { PigState } from "@/lib/games/pig";
import type { SnakesAndLaddersState } from "@/lib/games/snakesAndLadders";
import type { TwentyOneState } from "@/lib/games/twentyOne";
import type { GemHuntState } from "@/lib/games/gemHunt";
import type { TugOfWarState } from "@/lib/games/tugOfWar";
import type { PrizeBidState } from "@/lib/games/prizeBid";
import type { ColorFloodState } from "@/lib/games/colorFlood";
import type { SumToFifteenState } from "@/lib/games/sumToFifteen";
import type { CornerRaceState } from "@/lib/games/cornerRace";
import type { WordRaceState } from "@/lib/games/wordRace";
import type { Room } from "@/lib/rooms/types";
import { ReversiBoard } from "./ReversiBoard";
import { CheckersBoard } from "./CheckersBoard";
import { MancalaBoard } from "./MancalaBoard";
import { UltimateTicTacToeBoard } from "./UltimateTicTacToeBoard";
import { HexBoard } from "./HexBoard";
import { NineMensMorrisBoard } from "./NineMensMorrisBoard";
import { IsolationBoard } from "./IsolationBoard";
import { DomineeringBoard } from "./DomineeringBoard";
import { FoxAndHoundsBoard } from "./FoxAndHoundsBoard";
import { ChompBoard } from "./ChompBoard";
import { PigBoard } from "./PigBoard";
import { SnakesAndLaddersBoard } from "./SnakesAndLaddersBoard";
import { TwentyOneBoard } from "./TwentyOneBoard";
import { GemHuntBoard } from "./GemHuntBoard";
import { TugOfWarBoard } from "./TugOfWarBoard";
import { PrizeBidBoard } from "./PrizeBidBoard";
import { ColorFloodBoard } from "./ColorFloodBoard";
import { SumToFifteenBoard } from "./SumToFifteenBoard";
import { CornerRaceBoard } from "./CornerRaceBoard";
import { WordRaceBoard } from "./WordRaceBoard";

import { ConnectFourBoard } from "./ConnectFourBoard";
import { DotsAndBoxesBoard } from "./DotsAndBoxesBoard";
import { FiveInARowBoard } from "./FiveInARowBoard";
import type { GameBoardProps } from "./gameBoardProps";
import { HiddenFleetBoard } from "./HiddenFleetBoard";
import { LastStickBoard } from "./LastStickBoard";
import { MemoryMatchBoard } from "./MemoryMatchBoard";
import { NumberDuelBoard } from "./NumberDuelBoard";
import { RockPaperScissorsBoard } from "./RockPaperScissorsBoard";
import { TicTacToeBoard } from "./TicTacToeBoard";

/** Picks the right board component for the room's game. */
export function GameBoard({ room, ...rest }: GameBoardProps<unknown>) {
  switch (room.game_type) {
    case "tic-tac-toe":
      return <TicTacToeBoard room={room as Room<TicTacToeState>} {...rest} />;
    case "connect-four":
      return <ConnectFourBoard room={room as Room<ConnectFourState>} {...rest} />;
    case "rock-paper-scissors":
      return <RockPaperScissorsBoard room={room as Room<RockPaperScissorsState>} {...rest} />;
    case "dots-and-boxes":
      return <DotsAndBoxesBoard room={room as Room<DotsAndBoxesState>} {...rest} />;
    case "five-in-a-row":
      return <FiveInARowBoard room={room as Room<FiveInARowState>} {...rest} />;
    case "last-stick":
      return <LastStickBoard room={room as Room<LastStickState>} {...rest} />;
    case "number-duel":
      return <NumberDuelBoard room={room as Room<NumberDuelState>} {...rest} />;
    case "memory-match":
      return <MemoryMatchBoard room={room as Room<MemoryMatchState>} {...rest} />;
    case "hidden-fleet":
      return <HiddenFleetBoard room={room as Room<HiddenFleetState>} {...rest} />;
    case "reversi":
      return <ReversiBoard room={room as Room<ReversiState>} {...rest} />;
    case "checkers":
      return <CheckersBoard room={room as Room<CheckersState>} {...rest} />;
    case "mancala":
      return <MancalaBoard room={room as Room<MancalaState>} {...rest} />;
    case "ultimate-tic-tac-toe":
      return <UltimateTicTacToeBoard room={room as Room<UltimateTicTacToeState>} {...rest} />;
    case "hex":
      return <HexBoard room={room as Room<HexState>} {...rest} />;
    case "nine-mens-morris":
      return <NineMensMorrisBoard room={room as Room<NineMensMorrisState>} {...rest} />;
    case "isolation":
      return <IsolationBoard room={room as Room<IsolationState>} {...rest} />;
    case "domineering":
      return <DomineeringBoard room={room as Room<DomineeringState>} {...rest} />;
    case "fox-and-hounds":
      return <FoxAndHoundsBoard room={room as Room<FoxAndHoundsState>} {...rest} />;
    case "chomp":
      return <ChompBoard room={room as Room<ChompState>} {...rest} />;
    case "pig":
      return <PigBoard room={room as Room<PigState>} {...rest} />;
    case "snakes-and-ladders":
      return <SnakesAndLaddersBoard room={room as Room<SnakesAndLaddersState>} {...rest} />;
    case "twenty-one":
      return <TwentyOneBoard room={room as Room<TwentyOneState>} {...rest} />;
    case "gem-hunt":
      return <GemHuntBoard room={room as Room<GemHuntState>} {...rest} />;
    case "tug-of-war":
      return <TugOfWarBoard room={room as Room<TugOfWarState>} {...rest} />;
    case "prize-bid":
      return <PrizeBidBoard room={room as Room<PrizeBidState>} {...rest} />;
    case "color-flood":
      return <ColorFloodBoard room={room as Room<ColorFloodState>} {...rest} />;
    case "sum-to-fifteen":
      return <SumToFifteenBoard room={room as Room<SumToFifteenState>} {...rest} />;
    case "corner-race":
      return <CornerRaceBoard room={room as Room<CornerRaceState>} {...rest} />;
    case "word-race":
      return <WordRaceBoard room={room as Room<WordRaceState>} {...rest} />;
  }
}
