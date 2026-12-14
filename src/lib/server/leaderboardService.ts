import "server-only";
import type { GameType } from "@/lib/games/types";
import { LEADERBOARD_SIZE, type Leaderboard, type LeaderboardRow } from "@/lib/leaderboard/types";
import { publicPlayerOf, type PublicProfileRow } from "./accountService";
import { RoomError } from "./roomError";
import { getSupabaseAdmin } from "./supabaseAdmin";

interface RatingRow extends Omit<PublicProfileRow, "id"> {
  user_id: string;
  rating: number | null;
  games: number;
  wins: number;
  losses: number;
  draws: number;
}

function toLeaderboardRow(row: RatingRow, rank: number): LeaderboardRow {
  return {
    ...publicPlayerOf({ ...row, id: row.user_id }),
    rank,
    rating: row.rating,
    games: row.games,
    wins: row.wins,
    losses: row.losses,
    draws: row.draws,
  };
}

/**
 * Top players for one game (by rating), or for every game (`gameType` null, by total wins).
 * Only ranked games count: online games where every seat is a different signed-in player.
 */
export async function getLeaderboard(gameType: GameType | null, viewerId: string | null): Promise<Leaderboard> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.rpc("leaderboard_rows", { p_game_type: gameType, p_limit: LEADERBOARD_SIZE });
  if (error) {
    throw new RoomError("Could not load the leaderboard.", 500, error.message);
  }

  const rows = ((data ?? []) as RatingRow[]).map((row, index) => toLeaderboardRow(row, index + 1));
  if (!viewerId) {
    return { rows, me: null };
  }

  const inTop = rows.find((row) => row.id === viewerId);
  if (inTop) {
    return { rows, me: inTop };
  }

  const [{ data: rank, error: rankError }, { data: mine, error: mineError }] = await Promise.all([
    supabase.rpc("leaderboard_rank", { p_user_id: viewerId, p_game_type: gameType }),
    supabase.rpc("leaderboard_rows", { p_game_type: gameType, p_limit: 1, p_user_id: viewerId }),
  ]);
  if (rankError || mineError) {
    // The board itself loaded fine; just leave out the viewer's own line.
    console.warn("Could not load the viewer's rank:", rankError?.message ?? mineError?.message);
    return { rows, me: null };
  }

  const myRow = ((mine ?? []) as RatingRow[])[0];
  return { rows, me: myRow && typeof rank === "number" ? toLeaderboardRow(myRow, rank) : null };
}
