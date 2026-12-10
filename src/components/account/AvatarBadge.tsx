import { getAvatar } from "@/lib/store/catalog";

const SIZE_CLASS = {
  sm: "h-8 w-8 text-lg",
  md: "h-11 w-11 text-2xl",
  lg: "h-20 w-20 text-5xl",
} as const;

interface AvatarBadgeProps {
  avatarId: string | undefined;
  size?: keyof typeof SIZE_CLASS;
  className?: string;
}

/** A round character badge: the avatar's emoji on its own colour. */
export function AvatarBadge({ avatarId, size = "md", className = "" }: AvatarBadgeProps) {
  const avatar = getAvatar(avatarId);
  return (
    <span
      role="img"
      aria-label={avatar.name}
      className={`inline-flex shrink-0 items-center justify-center rounded-full ring-2 ring-white/15 ${SIZE_CLASS[size]} ${className}`}
      style={{ background: `radial-gradient(circle at 35% 30%, ${avatar.detail}, ${avatar.detail}99 70%)` }}
    >
      {avatar.icon}
    </span>
  );
}
