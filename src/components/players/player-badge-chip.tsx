import { BadgeIcon } from "@/components/players/badge-icon";
import { getBadgeCategory, getBadgeTone } from "@/lib/badges";
import type { Badge } from "@/lib/types";

/**
 * A badge/role chip shown on a player profile. Hovering (or focusing) reveals a
 * tooltip with the badge label and the admin-authored description, so a visitor
 * always knows what the badge means.
 */
export function BadgeChip({
  badge,
  variant = "chip",
  tooltip = true,
}: {
  badge: Badge;
  /** "chip" shows the icon + label; "icon" is a compact icon-only pill. */
  variant?: "chip" | "icon";
  tooltip?: boolean;
}) {
  const tone = getBadgeTone(badge.tone);
  const category = getBadgeCategory(badge.category);
  const iconSize = variant === "icon" ? 18 : 14;

  return (
    <span className="group/badge relative inline-flex">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border font-bold uppercase tracking-wider transition-transform duration-150 group-hover/badge:-translate-y-0.5 ${
          variant === "icon" ? "p-1.5" : "px-2.5 py-1 text-[11px]"
        }`}
        style={{ color: tone.fg, borderColor: tone.border, backgroundColor: tone.bg }}
      >
        <BadgeIcon iconKey={badge.icon_key} size={iconSize} />
        {variant === "chip" ? <span className="whitespace-nowrap">{badge.label}</span> : null}
      </span>

      {tooltip ? (
        <span
          role="tooltip"
          className="pointer-events-none absolute left-1/2 top-full z-40 mt-2 w-56 -translate-x-1/2 opacity-0 transition-opacity duration-150 group-hover/badge:opacity-100 group-focus-within/badge:opacity-100"
        >
          <span className="block border brass-hairline bg-night-elevated p-3 text-left shadow-2xl">
            <span
              className="block text-[10px] font-bold uppercase tracking-[0.18em]"
              style={{ color: tone.border }}
            >
              {category.label} Badge
            </span>
            <span className="mt-1 block font-display font-black text-sm text-ivory leading-tight">
              {badge.label}
            </span>
            {badge.description ? (
              <span className="mt-1 block text-xs leading-relaxed text-ivory-muted">
                {badge.description}
              </span>
            ) : null}
          </span>
        </span>
      ) : null}
    </span>
  );
}

/** Wrap the player's visible badges into a responsive row. */
export function BadgeShelf({
  badges,
  emptyHint,
}: {
  badges: Badge[];
  emptyHint?: string;
}) {
  if (badges.length === 0) {
    return emptyHint ? <p className="text-xs text-ivory-muted">{emptyHint}</p> : null;
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      {badges.map((b) => (
        <BadgeChip key={b.id} badge={b} />
      ))}
    </div>
  );
}
