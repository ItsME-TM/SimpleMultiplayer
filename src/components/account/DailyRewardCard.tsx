"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { claimDailyReward, useAuth } from "@/lib/client/auth";
import { DAILY_REWARDS } from "@/lib/store/catalog";

/**
 * The daily login reward: a week of growing rewards for coming back every day.
 * Shows nothing for guests. `hideWhenClaimed` keeps the home page tidy once today's coins are in.
 */
export function DailyRewardCard({ hideWhenClaimed = false }: { hideWhenClaimed?: boolean }) {
  const { session, account } = useAuth();
  const [isClaiming, setIsClaiming] = useState(false);
  const [justClaimed, setJustClaimed] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!session || !account) {
    return null;
  }
  const { daily } = account;
  if (hideWhenClaimed && !daily.canClaim && justClaimed === null) {
    return null;
  }

  // Which day of the week-long cycle is today (0-based), and how many are already done.
  const todayIndex = (daily.canClaim ? daily.streak : Math.max(daily.streak - 1, 0)) % DAILY_REWARDS.length;
  const doneCount = daily.canClaim ? todayIndex : todayIndex + 1;

  async function handleClaim() {
    setIsClaiming(true);
    setError(null);
    try {
      setJustClaimed(await claimDailyReward());
    } catch (claimError) {
      setError(claimError instanceof Error ? claimError.message : "Could not claim the reward.");
    } finally {
      setIsClaiming(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-warning/40 bg-warning/10 p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-bold">🎁 Daily reward</p>
          <p className="text-sm text-muted">
            {daily.streak > 0
              ? `🔥 ${daily.streak}-day streak. Come back every day for bigger rewards.`
              : "Come back every day for bigger rewards."}
          </p>
        </div>
        {daily.canClaim ? (
          <Button disabled={isClaiming} onClick={() => void handleClaim()} className="shrink-0">
            {isClaiming ? "…" : `Claim 🪙 ${daily.nextReward}`}
          </Button>
        ) : (
          <span className="shrink-0 text-right text-xs text-muted">
            Tomorrow:
            <br />
            <span className="font-semibold text-warning">🪙 {daily.nextReward}</span>
          </span>
        )}
      </div>

      <ol className="grid grid-cols-7 gap-1 text-center text-xs" aria-label="Rewards for each day of the week">
        {DAILY_REWARDS.map((coins, day) => {
          const isDone = day < doneCount;
          const isToday = day === todayIndex && daily.canClaim;
          return (
            <li
              key={day}
              className={
                "rounded-lg border px-0.5 py-1 " +
                (isDone
                  ? "border-success/50 bg-success/15 text-success"
                  : isToday
                    ? "border-warning bg-warning/20 font-bold"
                    : "border-line text-muted")
              }
            >
              <span className="block">Day {day + 1}</span>
              <span className="block font-semibold">{isDone ? "✓" : coins}</span>
            </li>
          );
        })}
      </ol>

      {justClaimed !== null && (
        <p className="animate-pop-in text-center font-bold text-warning">🪙 +{justClaimed} coins! See you tomorrow.</p>
      )}
      {error && (
        <p role="alert" className="text-center text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
