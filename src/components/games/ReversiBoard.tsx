"use client";

import { countDiscs, findFlips, REVERSI_SIZE, type ReversiMove, type ReversiState } from "@/lib/games/reversi";
import { SEAT_BACKGROUND_CLASS } from "@/lib/games/seatStyles";
import { cellButtonClass, isMyTurn, seatName } from "./boardHelpers";
import { usePreviousBoard } from "./feedback";
import type { GameBoardProps } from "./gameBoardProps";
import { ScoreBar } from "./ScoreBar";

export function ReversiBoard({ room, mySeat, isSending, onMove }: GameBoardProps<ReversiState>) {
  const { board, lastMoveIndex, passedSeat } = room.state;
  const myTurn = isMyTurn(room, mySeat);
  const previousBoard = usePreviousBoard(board);

  return (
    <div className="flex flex-col items-center gap-4">
      <ScoreBar room={room} mySeat={mySeat} scores={countDiscs(board)} label="discs" />
      <div
        className="grid w-full max-w-md gap-0.5 rounded-2xl border border-line bg-emerald-900 p-1.5"
        style={{ gridTemplateColumns: `repeat(${REVERSI_SIZE}, minmax(0, 1fr))` }}
      >
        {board.map((cell, index) => {
          const canPlay = myTurn && !isSending && mySeat !== null && findFlips(board, mySeat, index).length > 0;
          const move: ReversiMove = { cell: index };
          return (
            <button
              key={index}
              type="button"
              aria-label={`Square ${index + 1}`}
              disabled={!canPlay}
              onClick={() => onMove(move)}
              className={`${cellButtonClass(canPlay)} rounded-sm bg-emerald-700`}
            >
              {cell !== null && (
                <span
                  // Keyed by colour so a flipped disc remounts and plays its flip.
                  key={cell}
                  className={
                    `absolute inset-1 rounded-full ${SEAT_BACKGROUND_CLASS[cell]} ` +
                    (index === lastMoveIndex
                      ? "animate-pop-in ring-2 ring-warning"
                      : previousBoard && previousBoard[index] !== null && previousBoard[index] !== cell
                        ? "animate-flip-in"
                        : "")
                  }
                />
              )}
              {canPlay && <span className="h-2 w-2 rounded-full bg-white/40" />}
            </button>
          );
        })}
      </div>
      {passedSeat !== null && room.status === "playing" && (
        <p className="text-sm text-muted">{seatName(room, mySeat, passedSeat)} had no move and passed.</p>
      )}
      <p className="text-xs text-muted">Place a disc so it traps a line of the other color, and those discs flip to yours.</p>
    </div>
  );
}
