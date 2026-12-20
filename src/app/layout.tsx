import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { HeaderAccount } from "@/components/account/HeaderAccount";
import { ChatToasts } from "@/components/friends/ChatToasts";
import { InviteToasts } from "@/components/friends/InviteToasts";
import { EARLY_INSTALL_SCRIPT } from "@/components/pwa/earlyInstallScript";
import { PwaSetup } from "@/components/pwa/PwaSetup";
import { NewGamesButton } from "@/components/steam/NewGamesButton";
import { SplashScreen } from "@/components/splash/SplashScreen";
import { SPLASH_HEAD_SCRIPT } from "@/lib/splash";
import { appleStartupImages } from "@/lib/splashDevices";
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
  applicationName: "Simple Multiplayer",
  // Lets iPhone users add it to the Home Screen as an app too (Safari: Share, then Add to Home Screen).
  appleWebApp: {
    capable: true,
    title: "Multiplayer",
    statusBarStyle: "black",
    // Launch images iOS shows while the home-screen app starts (they match the intro's first frame).
    startupImage: appleStartupImages,
  },
};

/** Colours the phone's status bar and the installed app's title bar to match the page. */
export const viewport: Viewport = {
  themeColor: "#06101c",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the head script below may add data-splash="off" before React loads.
    <html lang="en" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <head>
        {/* Decides before the first paint whether the launch intro plays (once per visit or app launch). */}
        <script dangerouslySetInnerHTML={{ __html: SPLASH_HEAD_SCRIPT }} />
        {/* Chrome can offer installing before React loads; this keeps the offer for the Install button. */}
        <script dangerouslySetInnerHTML={{ __html: EARLY_INSTALL_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        <SplashScreen />
        <header className="mx-auto flex w-full max-w-4xl items-center justify-between gap-2 px-4 py-3 sm:py-5">
          {/* One line at every width: phones under 390px wide show only the die, phones show "Multiplayer", wider screens the full name. */}
          {/* Top-left corner: the logo, then the New on Steam button with its count of new games. */}
          <div className="flex min-w-0 items-center gap-0.5 sm:gap-2">
            <Link
              href="/"
              aria-label="Simple Multiplayer home"
              className="flex min-w-0 items-center gap-1.5 text-base font-bold tracking-tight whitespace-nowrap sm:text-lg"
            >
              <span aria-hidden className="text-xl leading-none sm:text-lg">🎲</span>
              <span aria-hidden className="hidden min-w-0 truncate min-[390px]:inline">
                <span className="hidden sm:inline">Simple </span>
                <span className="text-accent">Multiplayer</span>
              </span>
            </Link>
            <NewGamesButton />
          </div>
          <HeaderAccount />
        </header>
        <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 pb-10 sm:pb-12">{children}</main>
        {/* Reads the URL, so it streams in after the page instead of blocking prerendering. */}
        <Suspense fallback={null}>
          <InviteToasts />
          <ChatToasts />
        </Suspense>
        <PwaSetup />
      </body>
    </html>
  );
}
