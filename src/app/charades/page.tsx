import type { Metadata } from "next";
import { CharadesGame } from "@/components/charades/CharadesGame";

export const metadata: Metadata = {
  title: "Charades Rush - Simple Multiplayer",
  description: "A pass-and-play team party game. Act out or describe words against the clock on one phone.",
};

export default function CharadesPage() {
  return <CharadesGame />;
}
