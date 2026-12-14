import type { Metadata } from "next";
import { LeaderboardView } from "@/components/leaderboard/LeaderboardView";

export const metadata: Metadata = {
  title: "Leaderboard - Simple Multiplayer",
  description: "The best players for every game, ranked by rating.",
};

export default function LeaderboardPage() {
  return <LeaderboardView />;
}
