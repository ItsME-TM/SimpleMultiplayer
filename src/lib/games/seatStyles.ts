/**
 * Tailwind classes per seat (index = seat) so every game colors players the same way.
 * Written out in full, not built from strings, so Tailwind can find them. Up to 8 seats.
 */
export const SEAT_TEXT_CLASS: readonly string[] = [
  "text-seat-0",
  "text-seat-1",
  "text-seat-2",
  "text-seat-3",
  "text-seat-4",
  "text-seat-5",
  "text-seat-6",
  "text-seat-7",
];

export const SEAT_BACKGROUND_CLASS: readonly string[] = [
  "bg-seat-0",
  "bg-seat-1",
  "bg-seat-2",
  "bg-seat-3",
  "bg-seat-4",
  "bg-seat-5",
  "bg-seat-6",
  "bg-seat-7",
];

export const SEAT_BORDER_CLASS: readonly string[] = [
  "border-seat-0",
  "border-seat-1",
  "border-seat-2",
  "border-seat-3",
  "border-seat-4",
  "border-seat-5",
  "border-seat-6",
  "border-seat-7",
];
