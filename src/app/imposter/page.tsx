import type { Metadata } from "next";
import { ImposterGame } from "@/components/imposter/ImposterGame";

export const metadata: Metadata = {
  title: "Word Imposter - Simple Multiplayer",
  description: "A pass-and-play party game for 3 to 20 players. Everyone knows the secret word except the imposter.",
};

export default function ImposterPage() {
  return <ImposterGame />;
}
