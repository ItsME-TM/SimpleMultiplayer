import type { PlayerLook } from "@/lib/store/account";
import { getCosmetic } from "@/lib/store/catalog";

interface PlayerNameProps {
  name: string;
  look?: PlayerLook;
  className?: string;
}

/** A player's name in their store name effect, followed by their animated badge. */
export function PlayerName({ name, look, className = "" }: PlayerNameProps) {
  const nameFx = getCosmetic("nameFx", look?.nameFx);
  const badge = getCosmetic("badge", look?.badge);

  return (
    <span className={`inline-flex max-w-full min-w-0 items-center gap-1 align-bottom ${className}`}>
      <span className={`truncate ${nameFx ? `name-fx ${nameFx.id}` : ""}`}>{name}</span>
      {badge && (
        <span role="img" aria-label={badge.name} title={badge.name} className={`badge-fx ${badge.id} shrink-0`}>
          {badge.icon}
        </span>
      )}
    </span>
  );
}
