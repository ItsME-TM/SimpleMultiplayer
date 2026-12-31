"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { TextInput } from "@/components/ui/TextInput";
// Google login is turned off for now. To bring it back, add `signInWithGoogle` to this import,
// un-comment it in src/lib/client/auth.ts, and un-comment the button below.
import { setDisplayName, signInWithEmail, signOut, signUpWithEmail, useAuth } from "@/lib/client/auth";
import { PLAYER_NAME_MAX_LENGTH } from "@/lib/rooms/types";
import { formatCoinsFull } from "@/lib/format/coins";
import {
  COINS_FOR_DRAW,
  COINS_FOR_WIN,
  COSMETIC_SLOTS,
  DAILY_GAME_COIN_CAP,
  DAILY_REWARDS,
  getAvatar,
  getCosmetic,
  STARTING_COINS,
} from "@/lib/store/catalog";
import { AvatarBadge } from "./AvatarBadge";
import { DailyRewardCard } from "./DailyRewardCard";
import { NotificationSettings } from "./NotificationSettings";

type Mode = "sign-in" | "sign-up";

/** True when this page was opened from a sign-up confirmation email (Supabase adds these to the address). */
function cameFromEmailLink(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  const params = new URLSearchParams(window.location.search);
  return params.has("code") || params.has("error_description");
}

/** Signs out, with a busy state and a message if it fails. */
function SignOutButton() {
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setIsBusy(true);
    setError(null);
    try {
      await signOut();
    } catch (signOutError) {
      setError(signOutError instanceof Error ? signOutError.message : "Could not sign out. Please try again.");
      setIsBusy(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-1">
      <Button variant="secondary" className="w-full" disabled={isBusy} onClick={() => void handleClick()}>
        {isBusy ? "Signing out…" : "Sign out"}
      </Button>
      {error && (
        <p role="alert" className="text-center text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
const MIN_PASSWORD_LENGTH = 6;

function SignInForm() {
  const [mode, setMode] = useState<Mode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  // Back from the email confirmation link but not signed in: on iPhone the link opens in Safari,
  // which can't finish a sign-in started in the home-screen app. The email is confirmed anyway.
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(() =>
    cameFromEmailLink() ? { text: "Your email is confirmed 🎉 Sign in below with your email and password.", isError: false } : null,
  );

  useEffect(() => {
    // Tidy the address so a refresh doesn't show the note again.
    if (cameFromEmailLink()) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  async function run(action: () => Promise<void>) {
    setIsBusy(true);
    setMessage(null);
    try {
      await action();
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Something went wrong.", isError: true });
    } finally {
      setIsBusy(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(async () => {
      if (mode === "sign-in") {
        await signInWithEmail(email.trim(), password);
        return;
      }
      const isReady = await signUpWithEmail(email.trim(), password);
      if (!isReady) {
        setMessage({ text: "Almost done! Check your email and tap the confirmation link.", isError: false });
      }
    });
  }

  return (
    <Panel className="mx-auto mt-6 flex w-full max-w-md flex-col gap-4">
      <div className="text-center">
        <h1 className="text-2xl font-bold">{mode === "sign-in" ? "Welcome back 👋" : "Create your account"}</h1>
        <p className="mt-1 text-sm text-muted">
          Win online games to earn 🪙 coins, then spend them on characters and funny emotes.
        </p>
      </div>

      {/* Google login is turned off for now (email only). Un-comment to re-enable, see note at the imports.
      <Button variant="secondary" disabled={isBusy} onClick={() => void run(signInWithGoogle)}>
        <span className="text-base">G</span> Continue with Google
      </Button>

      <div className="flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-line" /> or use email <span className="h-px flex-1 bg-line" />
      </div>
      */}

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <TextInput
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <TextInput
          type="password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
          placeholder={`Password (${MIN_PASSWORD_LENGTH}+ characters)`}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Button type="submit" disabled={isBusy}>
          {isBusy ? "Please wait…" : mode === "sign-in" ? "Sign in" : "Sign up"}
        </Button>
      </form>

      {message && (
        <p role="alert" className={`text-center text-sm ${message.isError ? "text-danger" : "text-success"}`}>
          {message.text}
        </p>
      )}

      <button
        type="button"
        className="text-sm text-muted underline hover:text-ink"
        onClick={() => {
          setMode(mode === "sign-in" ? "sign-up" : "sign-in");
          setMessage(null);
        }}
      >
        {mode === "sign-in" ? "New here? Create an account" : "Already have an account? Sign in"}
      </button>

      <p className="text-center text-xs text-muted">
        No account needed to play - <Link href="/" className="underline">jump in as a guest</Link>.
      </p>
    </Panel>
  );
}

/** The name other players see on leaderboards and in their friends list. */
function DisplayNameForm({ current }: { current: string | null }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const value = draft ?? current ?? "";
  const isChanged = value.trim().length > 0 && value.trim() !== current;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setMessage(null);
    try {
      await setDisplayName(value.trim());
      setDraft(null);
      setMessage({ text: "Saved ✓", isError: false });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Could not save.", isError: true });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="w-full text-left">
      <label htmlFor="display-name" className="mb-1 block text-sm font-semibold">
        Name on leaderboards
      </label>
      <div className="flex gap-2">
        <TextInput
          id="display-name"
          maxLength={PLAYER_NAME_MAX_LENGTH}
          autoComplete="nickname"
          placeholder="Your first room name is used"
          value={value}
          onChange={(event) => {
            setDraft(event.target.value);
            setMessage(null);
          }}
        />
        <Button type="submit" variant="secondary" className="shrink-0" disabled={!isChanged || isSaving}>
          Save
        </Button>
      </div>
      {message && <p className={`mt-1 text-xs ${message.isError ? "text-danger" : "text-success"}`}>{message.text}</p>}
    </form>
  );
}

export function AccountView() {
  const { isLoaded, session, account } = useAuth();

  if (!isLoaded) {
    return <p className="mt-10 animate-pulse text-center text-muted">Loading…</p>;
  }
  if (!session) {
    return <SignInForm />;
  }

  const worn = COSMETIC_SLOTS.flatMap((slot) => {
    const item = getCosmetic(slot, account?.[slot]);
    return item ? [`${item.icon} ${item.name}`] : [];
  });

  return (
    <Panel className="mx-auto mt-6 flex w-full max-w-md flex-col items-center gap-4 text-center">
      <AvatarBadge avatarId={account?.avatar} frameId={account?.frame} size="lg" className="mt-2" />
      <div>
        <p className="text-sm text-muted">{session.user.email}</p>
        <p className="text-sm text-muted">Playing as {getAvatar(account?.avatar).name}</p>
        {worn.length > 0 && <p className="text-sm text-muted">Showing off: {worn.join(", ")}</p>}
      </div>
      <p className="text-4xl font-extrabold text-warning">🪙 {account ? formatCoinsFull(account.coins) : "…"}</p>

      <div className="w-full text-left">
        <DailyRewardCard />
      </div>

      {account && <DisplayNameForm key={account.displayName ?? ""} current={account.displayName} />}

      {account && (
        <div className="flex w-full items-center justify-between gap-3 rounded-xl bg-surface-raised p-3 text-left text-sm">
          <div>
            <p className="text-muted">Your friend code</p>
            <p className="font-mono text-lg font-bold tracking-widest text-accent">{account.friendCode}</p>
          </div>
          <Link href="/friends" className="rounded-xl border border-line px-3 py-2 font-semibold hover:border-accent">
            👥 Friends
          </Link>
        </div>
      )}

      <NotificationSettings />

      <div className="w-full rounded-xl bg-surface-raised p-4 text-left text-sm">
        <p className="mb-2 font-semibold">How to earn coins</p>
        <ul className="flex flex-col gap-1 text-muted">
          <li>🏆 Win an online game: +{COINS_FOR_WIN}</li>
          <li>🤝 Draw: +{COINS_FOR_DRAW}</li>
          <li>📅 Daily reward: {DAILY_REWARDS[0]} to {DAILY_REWARDS[DAILY_REWARDS.length - 1]} a day, more for a streak</li>
          <li>🎁 New accounts start with {STARTING_COINS}</li>
          <li>⏱️ Up to {DAILY_GAME_COIN_CAP} coins from games per day</li>
          <li>📱 One-phone party games don&apos;t give coins</li>
        </ul>
      </div>

      <div className="flex w-full gap-2">
        <Link
          href="/store"
          className="flex-1 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-strong"
        >
          🛍️ Open store
        </Link>
        <SignOutButton />
      </div>
    </Panel>
  );
}
