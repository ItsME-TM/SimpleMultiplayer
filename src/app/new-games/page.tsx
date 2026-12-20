import type { Metadata } from "next";
import { NewGamesView } from "@/components/steam/NewGamesView";

export const metadata: Metadata = {
  title: "New on Steam - Simple Multiplayer",
  description: "Popular games released on Steam in the last 30 days, updated every day.",
};

export default function NewGamesPage() {
  return <NewGamesView />;
}
