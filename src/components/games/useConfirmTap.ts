"use client";

import { useState } from "react";

/**
 * For boards with small cells (Five in a Row, Hex), a finger can easily land one cell off. On
 * touch screens the first tap only marks the cell and a second tap on it plays; tapping another
 * cell moves the mark. With a mouse, one click still plays. The mark clears when the game moves on.
 */
export function useConfirmTap(stateKey: string) {
  const [pick, setPick] = useState<{ stateKey: string; cell: number } | null>(null);
  const picked = pick?.stateKey === stateKey ? pick.cell : null;

  function tap(cell: number, play: () => void) {
    const isTouch = window.matchMedia("(pointer: coarse)").matches;
    if (!isTouch || picked === cell) {
      setPick(null);
      play();
      return;
    }
    setPick({ stateKey, cell });
  }

  return { picked, tap };
}
