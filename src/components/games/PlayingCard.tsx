import { CARD_RANK_LABELS, CARD_SUITS, isRedSuit, rankOf, suitOf } from "@/lib/games/cards";
import { PRESS_CLASS } from "./boardHelpers";

type CardSize = "sm" | "md" | "lg";

const SIZE_CLASS: Record<CardSize, string> = {
  sm: "h-12 w-9 text-xs",
  md: "h-14 w-10 text-sm",
  lg: "h-20 w-14 text-lg",
};

/** A face-up playing card. Pass `onClick` to make it a button. */
export function PlayingCard({
  card,
  size = "md",
  isPlayable = false,
  isDimmed = false,
  className = "",
  onClick,
}: {
  card: number;
  size?: CardSize;
  isPlayable?: boolean;
  isDimmed?: boolean;
  className?: string;
  onClick?: () => void;
}) {
  const suit = suitOf(card);
  const content = (
    <>
      <span className="leading-none">{CARD_RANK_LABELS[rankOf(card)]}</span>
      <span className="text-[1.4em] leading-none">{CARD_SUITS[suit]}</span>
    </>
  );
  const classes =
    `flex shrink-0 flex-col items-center justify-center rounded-lg border-2 bg-white font-bold shadow transition ${SIZE_CLASS[size]} ` +
    (isRedSuit(suit) ? "text-red-600 " : "text-slate-900 ") +
    (isPlayable ? `border-accent shadow-lg shadow-accent/30 hover:-translate-y-1 cursor-pointer ${PRESS_CLASS} ` : "border-black/10 ") +
    (isDimmed ? "opacity-50 " : "") +
    className;

  if (onClick) {
    return (
      <button type="button" disabled={!isPlayable} onClick={onClick} className={classes}>
        {content}
      </button>
    );
  }
  return <span className={classes}>{content}</span>;
}

/** The back of a card, for the draw pile and other players' hands. */
export function CardBack({ size = "md", label }: { size?: CardSize; label?: string }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-lg border-2 border-white/20 bg-gradient-to-br from-indigo-700 to-sky-800 font-bold text-white shadow ${SIZE_CLASS[size]}`}
    >
      {label}
    </span>
  );
}
