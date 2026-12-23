import {
  Anchor,
  Award,
  BadgeCheck,
  Bomb,
  Compass,
  Crosshair,
  Crown,
  Flame,
  Gem,
  Ghost,
  HeartHandshake,
  Medal,
  Rocket,
  Ruler,
  Shield,
  Skull,
  Sparkles,
  Star,
  Swords,
  Target,
  Trophy,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { isWeaponIcon } from "@/lib/badges";

/** Lucide glyphs selectable as badge icons. */
const LUCIDE: Record<string, LucideIcon> = {
  crown: Crown,
  shield: Shield,
  bomb: Bomb,
  zap: Zap,
  crosshair: Crosshair,
  star: Star,
  award: Award,
  trophy: Trophy,
  medal: Medal,
  flame: Flame,
  target: Target,
  swords: Swords,
  sparkles: Sparkles,
  users: Users,
  "heart-handshake": HeartHandshake,
  rocket: Rocket,
  skull: Skull,
  ghost: Ghost,
  gem: Gem,
  compass: Compass,
  anchor: Anchor,
  ruler: Ruler,
  "badge-check": BadgeCheck,
};

/**
 * Built-in weapon glyphs. Lucide ships no firearms, so these are small
 * hand-drawn line-art silhouettes rendered with the same stroke conventions.
 */
const WEAPONS: Record<string, string[]> = {
  "weapon-sniper": [
    "M16 11h6v2h-6",
    "M7 10h9v4H7z",
    "M9 6.5h5v3H9z",
    "M10 9.5v.5M13 9.5v.5",
    "M8 14l-1.5 5H9l1.5-5",
    "M7 10L3 9v6l4-1z",
  ],
  "weapon-ar": [
    "M17 11.5h5v2h-5",
    "M5 10.5h12v3.5H5z",
    "M8 14l-1 5H9.5l1-5",
    "M11.5 14h3l-1 5h-2.5z",
    "M9 7.5h3.5v3H9z",
    "M5 10.5L2 9.5v5l3-1z",
  ],
  "weapon-smg": [
    "M6 11h9v3H6z",
    "M15 11.5h4v2h-4",
    "M8 14l-1 4H9.5l1-4",
    "M11.5 14h2.5v4h-2.5z",
    "M6 11L3 10v4l3-1z",
    "M9 8h4v3H9z",
  ],
  "weapon-shotgun": [
    "M3 11h16v2.5H3z",
    "M19 11.5h3v1.5h-3",
    "M7 13.5h6v2H7z",
    "M3 11L1 10v4l2-1z",
    "M13 13.5v2.5",
  ],
  "weapon-pistol": ["M4 8h12v4h-3l-1.5 2.5H8L6.5 19H4l1.5-4.5H4z"],
  "weapon-lmg": [
    "M18 11.5h4v2h-4",
    "M5 10.5h13v3.5H5z",
    "M7.5 14h5v3.5h-5z",
    "M9 17.5v3M11 17.5v3",
    "M5 10.5L2 9.5v5l3-1z",
    "M9 7.5h5v3H9z",
  ],
  "weapon-launcher": [
    "M4 10.5h13v3.5H4z",
    "M17 10l4.5 2.5L17 15z",
    "M8 14l-1.5 5H9l1.5-5",
    "M4 10.5L1.5 9.5v5l2.5-1z",
    "M11 7.5h3.5v3H11z",
  ],
};

function WeaponGlyph({
  weapon,
  size,
  className,
}: {
  weapon: string;
  size: number;
  className?: string;
}) {
  const paths = WEAPONS[weapon] ?? WEAPONS["weapon-ar"]!;
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      {paths.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}

/** Renders a badge icon from an icon key (lucide glyph or built-in weapon glyph). */
export function BadgeIcon({
  iconKey,
  size = 16,
  className,
  style,
}: {
  iconKey: string | null | undefined;
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  if (isWeaponIcon(iconKey)) {
    return <WeaponGlyph weapon={iconKey as string} size={size} className={className} />;
  }
  const Icon = LUCIDE[iconKey ?? ""] ?? Award;
  return <Icon size={size} className={className} style={style} strokeWidth={2} />;
}
