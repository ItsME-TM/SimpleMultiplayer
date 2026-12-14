import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { HeaderAccount } from "@/components/account/HeaderAccount";
import { InviteToasts } from "@/components/friends/InviteToasts";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Simple Multiplayer - free games with friends",
  description: "Play 30+ two-player games with a friend in real time. Play as a guest, or sign in to win coins for avatars and emotes.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <header className="mx-auto flex w-full max-w-4xl items-center justify-between px-4 py-3 sm:py-5">
          <Link href="/" className="text-lg font-bold tracking-tight">
            🎲 Simple <span className="text-accent">Multiplayer</span>
          </Link>
          <HeaderAccount />
        </header>
        <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 pb-10 sm:pb-12">{children}</main>
        {/* Reads the URL, so it streams in after the page instead of blocking prerendering. */}
        <Suspense fallback={null}>
          <InviteToasts />
        </Suspense>
      </body>
    </html>
  );
}
