import type { Metadata } from "next";
import { FriendsView } from "@/components/friends/FriendsView";

export const metadata: Metadata = {
  title: "Friends - Simple Multiplayer",
  description: "Add friends and invite them straight into your game rooms.",
};

export default function FriendsPage() {
  return <FriendsView />;
}
