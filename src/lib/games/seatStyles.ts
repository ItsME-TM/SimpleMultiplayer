import type { Seat } from "./types";

/** Tailwind classes per seat so every game colors players the same way. */
export const SEAT_TEXT_CLASS: Record<Seat, string> = {
  0: "text-seat-0",
  1: "text-seat-1",
};

export const SEAT_BACKGROUND_CLASS: Record<Seat, string> = {
  0: "bg-seat-0",
  1: "bg-seat-1",
};

export const SEAT_BORDER_CLASS: Record<Seat, string> = {
  0: "border-seat-0",
  1: "border-seat-1",
};
