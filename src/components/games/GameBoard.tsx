"use client";

import type { ConnectFourState } from "@/lib/games/connectFour";
import type { RockPaperScissorsState } from "@/lib/games/rockPaperScissors";
import type { TicTacToeState } from "@/lib/games/ticTacToe";
import type { Room } from "@/lib/rooms/types";
import { ConnectFourBoard } from "./ConnectFourBoard";
import type { GameBoardProps } from "./gameBoardProps";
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
  }
}
