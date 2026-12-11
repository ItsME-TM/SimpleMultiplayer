import { GAME_RULES } from "@/lib/games/rules";
import type { GameType } from "@/lib/games/types";

/** A fold-out "How to play" card for one game. */
export function HowToPlay({ gameType, defaultOpen = false }: { gameType: GameType; defaultOpen?: boolean }) {
  const { goal, rules } = GAME_RULES[gameType];
  return (
    <details open={defaultOpen} className="group rounded-xl border border-line bg-surface-raised/60 px-3 py-2 text-sm">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-semibold select-none">
        <span>📖 How to play</span>
        <span aria-hidden className="text-muted transition group-open:rotate-180">
          ▾
        </span>
      </summary>
      <div className="mt-2 flex flex-col gap-2">
        <p>
          <span className="font-semibold text-accent">Goal:</span> {goal}
        </p>
        <ul className="list-disc space-y-1 pl-5 text-muted">
          {rules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </div>
    </details>
  );
}
