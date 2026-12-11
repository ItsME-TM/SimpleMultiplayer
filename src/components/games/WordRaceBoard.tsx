"use client";

import { SEAT_TEXT_CLASS } from "@/lib/games/seatStyles";
import type { WordRaceMove, WordRaceState } from "@/lib/games/wordRace";
import { isMyTurn, seatName } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";
import { ScoreBar } from "./ScoreBar";

const KEYBOARD_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

export function WordRaceBoard({ room, mySeat, isSending, onMove }: GameBoardProps<WordRaceState>) {
  const { revealed, guessed, scores, lastGuess } = room.state;
  const myTurn = isMyTurn(room, mySeat) && !isSending;

  return (
    <div className="flex flex-col items-center gap-5">
      <ScoreBar room={room} mySeat={mySeat} scores={scores} label="points" />
      <div className="flex flex-wrap justify-center gap-1.5">
        {revealed.map((letter, index) => (
          <span
            key={index}
            className="flex h-12 w-9 items-center justify-center border-b-4 border-accent text-3xl font-bold uppercase sm:w-10"
          >
            {letter && <span className="animate-pop-in">{letter}</span>}
          </span>
        ))}
      </div>
      {lastGuess && (
        <p
          key={`${lastGuess.seat}-${lastGuess.letter}`}
          className={`text-sm text-muted ${lastGuess.hits > 0 ? "animate-pop-in" : "animate-shake"}`}
        >
          <span className={SEAT_TEXT_CLASS[lastGuess.seat]}>{seatName(room, mySeat, lastGuess.seat)}</span> guessed{" "}
          <b className="uppercase">{lastGuess.letter}</b>:{" "}
          {lastGuess.hits > 0 ? `${lastGuess.hits} found, +${lastGuess.hits}!` : "not in the word."}
        </p>
      )}
      <div className="flex flex-col items-center gap-1.5">
        {KEYBOARD_ROWS.map((row) => (
          <div key={row} className="flex gap-1">
            {row.split("").map((letter) => {
              const used = guessed.includes(letter);
              const isHit = used && revealed.includes(letter);
              const canPlay = myTurn && !used;
              const move: WordRaceMove = { letter };
              return (
                <button
                  key={letter}
                  type="button"
                  disabled={!canPlay}
                  onClick={() => onMove(move)}
                  className={
                    "h-11 w-8 rounded-md text-sm font-bold uppercase transition sm:w-9 " +
                    (used ? (isHit ? "bg-success/40 text-ink" : "bg-transparent text-muted/40") : "bg-surface-raised") +
                    (canPlay ? " cursor-pointer select-none hover:bg-accent hover:text-on-accent active:scale-90 active:bg-accent" : " cursor-default")
                  }
                >
                  {letter}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <p className="text-xs text-muted">
        Guess letters of the hidden word. Each time your letter appears you score a point and guess again. A miss passes
        the turn. When the word is done, the higher score wins.
      </p>
    </div>
  );
}
