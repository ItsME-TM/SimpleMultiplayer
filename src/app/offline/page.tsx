import type { Metadata } from "next";
import { OfflineHub } from "@/components/offline/OfflineHub";

export const metadata: Metadata = {
  title: "Offline games - Simple Multiplayer",
  description: "Board, dice and party games for 2 to 20 players on one phone. No internet or sign-in needed.",
};

export default function OfflinePage() {
  return <OfflineHub />;
}
