"use client";

import { useState } from "react";
import {
  CHESS_SIZE,
  colorOfPiece,
  colorOfSeat,
  kindOfPiece,
  legalTargets,
  PROMOTION_KINDS,
  type ChessKind,
  type ChessMove,
  type ChessPiece,
  type ChessState,
  type PromotionKind,
} from "@/lib/games/chess";
import { isMyTurn, PRESS_CLASS, seatName } from "./boardHelpers";
import type { GameBoardProps } from "./gameBoardProps";

/** Filled glyphs for both colours; the colour comes from CSS so pieces read well on any square. */
const GLYPHS: Record<ChessKind, string> = { K: "♚", Q: "♛", R: "♜", B: "♝", N: "♞", P: "♟" };
const FILES = "abcdefgh";
const PIECE_VALUES: Record<ChessKind, number> = { K: 0, Q: 9, R: 5, B: 3, N: 3, P: 1 };

function PieceGlyph({ piece, className = "" }: { piece: ChessPiece; className?: string }) {
  const isWhite = colorOfPiece(piece) === "w";
  return (
    <span
      className={`select-none leading-none ${isWhite ? "text-white" : "text-slate-950"} ${className}`}
      style={{
        textShadow: isWhite
          ? "0 0 2px #000, 0 0 1px #000, 0 1px 2px rgba(0,0,0,.6)"
          : "0 0 2px rgba(255,255,255,.7), 0 1px 1px rgba(255,255,255,.4)",
      }}
    >
      {GLYPHS[kindOfPiece(piece)]}
    </span>
  );
}

function CapturedRow({ pieces, label }: { pieces: ChessPiece[]; label: string }) {
  const sorted = [...pieces].sort((a, b) => PIECE_VALUES[kindOfPiece(b)] - PIECE_VALUES[kindOfPiece(a)]);
  return (
    <div className="flex min-h-6 w-full max-w-md items-center gap-1 text-sm text-muted">
      <span className="shrink-0">{label}</span>
      <span className="flex flex-wrap text-lg">
        {sorted.map((piece, index) => (
          <PieceGlyph key={index} piece={piece} />
        ))}
      </span>
    </div>
  );
}

function materialOf(pieces: ChessPiece[]): number {
  return pieces.reduce((sum, piece) => sum + PIECE_VALUES[kindOfPiece(piece)], 0);
}

export function ChessBoard({ room, mySeat, viewSeat, isSending, onMove }: GameBoardProps<ChessState>) {
  const state = room.state;
  const { board, lastMove, inCheck, captured, whiteSeat } = state;
  const myTurn = isMyTurn(room, mySeat) && !isSending;
  const myColor = mySeat === null ? "w" : colorOfSeat(state, mySeat);
  // The side shown at the bottom: your own, unless the board is set to stay still.
  const facingSeat = viewSeat === undefined ? mySeat : viewSeat;
  const viewColor = facingSeat === null ? "w" : colorOfSeat(state, facingSeat);
  const [selected, setSelected] = useState<number | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: number; to: number } | null>(null);

  const selectedPiece = selected !== null ? board[selected] : null;
  const canUseSelection = myTurn && selectedPiece !== null && colorOfPiece(selectedPiece) === myColor;
  const targets = canUseSelection && selected !== null ? legalTargets(state, selected) : [];
  const turnColor = colorOfSeat(state, state.turnSeat);
  const checkedKing = inCheck && room.status === "playing" ? board.indexOf(`${turnColor}K`) : -1;
  const order = Array.from({ length: CHESS_SIZE * CHESS_SIZE }, (_, index) => index);
  // Your own pieces sit at the bottom.
  const cells = viewColor === "b" ? [...order].reverse() : order;
  const blackSeat = whiteSeat === 0 ? 1 : 0;
  const topSeat = viewColor === "b" ? whiteSeat : blackSeat;
  const bottomSeat = viewColor === "b" ? blackSeat : whiteSeat;
  const lead = materialOf(captured.w) - materialOf(captured.b);

  function send(move: ChessMove) {
    setSelected(null);
    setPendingPromotion(null);
    onMove(move);
  }

  function handleClick(index: number) {
    if (!myTurn) {
      return;
    }
    if (selected !== null && targets.includes(index)) {
      const piece = board[selected];
      const lastRow = myColor === "w" ? 0 : CHESS_SIZE - 1;
      if (piece && kindOfPiece(piece) === "P" && Math.floor(index / CHESS_SIZE) === lastRow) {
        setPendingPromotion({ from: selected, to: index });
        return;
      }
      send({ from: selected, to: index });
      return;
    }
    const piece = board[index];
    setPendingPromotion(null);
    setSelected(piece && colorOfPiece(piece) === myColor && index !== selected ? index : null);
  }

  function seatLabel(seat: number, color: "w" | "b", advantage: number) {
    return `${color === "w" ? "⚪" : "⚫"} ${seatName(room, mySeat, seat)}${advantage > 0 ? ` +${advantage}` : ""}`;
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <CapturedRow
        pieces={topSeat === whiteSeat ? captured.w : captured.b}
        label={seatLabel(topSeat, topSeat === whiteSeat ? "w" : "b", topSeat === whiteSeat ? lead : -lead)}
      />
      <div className="grid w-full max-w-md grid-cols-8 overflow-hidden rounded-xl border-2 border-line shadow-lg">
        {cells.map((index) => {
          const piece = board[index];
          const row = Math.floor(index / CHESS_SIZE);
          const column = index % CHESS_SIZE;
          const isDark = (row + column) % 2 === 1;
          const isTarget = targets.includes(index);
          const isLast = lastMove !== null && (lastMove.from === index || lastMove.to === index);
          const isSelected = index === selected && canUseSelection;
          const isMine = piece !== null && colorOfPiece(piece) === myColor;
          const canClick = myTurn && (isTarget || isMine || selected !== null);
          const showFile = row === (viewColor === "b" ? 0 : CHESS_SIZE - 1);
          const showRank = column === (viewColor === "b" ? CHESS_SIZE - 1 : 0);
          return (
            <button
              key={index}
              type="button"
              aria-label={`${FILES[column]}${CHESS_SIZE - row}${piece ? ` ${piece}` : ""}`}
              disabled={!canClick}
              onClick={() => handleClick(index)}
              className={
                "relative flex aspect-square items-center justify-center " +
                (isDark ? "bg-[#7a8f5a]" : "bg-[#e9e4cf]") +
                (canClick ? ` cursor-pointer ${PRESS_CLASS}` : " cursor-default")
              }
            >
              {isLast && <span aria-hidden className="absolute inset-0 bg-amber-300/45" />}
              {isSelected && <span aria-hidden className="absolute inset-0 bg-sky-400/50" />}
              {index === checkedKing && <span aria-hidden className="absolute inset-0 animate-pulse bg-red-500/70" />}
              {showRank && (
                <span className={`absolute top-0.5 left-0.5 text-[9px] font-bold ${isDark ? "text-[#e9e4cf]" : "text-[#7a8f5a]"}`}>
                  {CHESS_SIZE - row}
                </span>
              )}
              {showFile && (
                <span className={`absolute right-0.5 bottom-0 text-[9px] font-bold ${isDark ? "text-[#e9e4cf]" : "text-[#7a8f5a]"}`}>
                  {FILES[column]}
                </span>
              )}
              {piece && (
                <PieceGlyph
                  piece={piece}
                  className={`relative text-[clamp(1.4rem,8vw,2.6rem)] ${lastMove?.to === index ? "animate-pop-in" : ""} ${isSelected ? "scale-110" : ""}`}
                />
              )}
              {isTarget &&
                (piece ? (
                  <span aria-hidden className="absolute inset-0.5 rounded-full border-4 border-black/30" />
                ) : (
                  <span aria-hidden className="absolute h-1/4 w-1/4 rounded-full bg-black/30" />
                ))}
            </button>
          );
        })}
      </div>
      <CapturedRow
        pieces={bottomSeat === whiteSeat ? captured.w : captured.b}
        label={seatLabel(bottomSeat, bottomSeat === whiteSeat ? "w" : "b", bottomSeat === whiteSeat ? lead : -lead)}
      />

      {pendingPromotion && (
        <div className="animate-pop-in flex items-center gap-2 rounded-xl border border-accent bg-surface-raised p-2">
          <span className="text-sm text-muted">Promote to:</span>
          {PROMOTION_KINDS.map((kind: PromotionKind) => (
            <button
              key={kind}
              type="button"
              onClick={() => send({ ...pendingPromotion, promotion: kind })}
              className={`flex h-12 w-12 items-center justify-center rounded-lg bg-[#e9e4cf] text-3xl ${PRESS_CLASS}`}
            >
              <PieceGlyph piece={`${myColor}${kind}`} />
            </button>
          ))}
        </div>
      )}

      {room.status === "playing" && inCheck && (
        <p className="animate-shake text-sm font-bold text-danger">
          {state.turnSeat === mySeat ? "You're in check!" : "Check!"}
        </p>
      )}
      {myTurn && !inCheck && !pendingPromotion && <p className="text-sm text-muted">Tap a piece, then a square.</p>}
    </div>
  );
}
