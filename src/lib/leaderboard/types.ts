import type { PublicPlayer } from "@/lib/store/account";

/** Ratings start here; a win against an equal player moves it about 16 points. */
export const STARTING_RATING = 1000;
export const LEADERBOARD_SIZE = 50;

export interface LeaderboardRow extends PublicPlayer {
  rank: number;
  /** Elo rating for one game. null on the all-games board, which ranks by wins. */
  rating: number | null;
  games: number;
  wins: number;
  losses: number;
  draws: number;
}

export interface Leaderboard {
  rows: LeaderboardRow[];
  /** The signed-in viewer's own place, also when they are outside the top rows. null for guests or before their first ranked game. */
  me: LeaderboardRow | null;
}
