import type { Metadata } from "next";
import { StoreView } from "@/components/store/StoreView";

export const metadata: Metadata = {
  title: "Store - Simple Multiplayer",
  description: "Spend the coins you win on characters and funny emotes.",
};

export default function StorePage() {
  return <StoreView />;
}
