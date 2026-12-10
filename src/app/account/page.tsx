import type { Metadata } from "next";
import { AccountView } from "@/components/account/AccountView";

export const metadata: Metadata = {
  title: "Account - Simple Multiplayer",
  description: "Sign in to earn coins from your wins.",
};

export default function AccountPage() {
  return <AccountView />;
}
