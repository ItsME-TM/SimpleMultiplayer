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
import type { Room } from "@/lib/rooms/types";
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
  }
}
