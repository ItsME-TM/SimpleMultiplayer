import { getAvatar, getCosmetic } from "@/lib/store/catalog";

const SIZE_CLASS = {
  sm: "h-8 w-8 text-lg",
  md: "h-11 w-11 text-2xl",
  lg: "h-20 w-20 text-5xl",
} as const;

interface AvatarBadgeProps {
  avatarId: string | undefined;
  /** Store frame id: an animated ring around the badge. */
  frameId?: string;
  size?: keyof typeof SIZE_CLASS;
  className?: string;
}

/** A round character badge: the avatar's emoji on its own colour, inside its animated frame if it has one. */
export function AvatarBadge({ avatarId, frameId, size = "md", className = "" }: AvatarBadgeProps) {
  const avatar = getAvatar(avatarId);
  const frame = getCosmetic("frame", frameId);
  const badge = (
    <span
      role="img"
      aria-label={frame ? `${avatar.name} in ${frame.name} frame` : avatar.name}
      className={
        `relative z-[1] inline-flex shrink-0 items-center justify-center rounded-full ${SIZE_CLASS[size]} ` +
        (frame ? "" : `ring-2 ring-white/15 ${className}`)
      }
      style={{ background: `radial-gradient(circle at 35% 30%, ${avatar.detail}, ${avatar.detail}99 70%)` }}
    >
      {avatar.icon}
    </span>
  );

  if (!frame) {
    return badge;
  }

  // Every moving part is a transform or opacity animation, so frames stay smooth with 8 players on screen.
  return (
    <span className={`avatar-frame avatar-frame-${size} ${frame.id} ${className}`}>
      <span className="frame-ring" aria-hidden />
      <span className="frame-glow" aria-hidden />
      {badge}
      {frame.particles && (
        <span className="frame-orbit" aria-hidden>
          <span className="frame-orbiter">{frame.particles[0]}</span>
        </span>
      )}
      {frame.topper && (
        <span className="frame-topper" aria-hidden>
          {frame.topper}
        </span>
      )}
    </span>
  );
}
