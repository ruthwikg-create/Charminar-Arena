/**
 * Badge / role catalog shared by the admin editor and public player profiles.
 *
 * Admins create badge types in `public.badges` and grant them to players via
 * `public.player_badges`. A badge has a category (role / weapon / achievement /
 * custom), an icon key (lucide glyph or built-in weapon glyph) and a tone that
 * colours the chip. The `description` is shown in the hover tooltip.
 */

export type BadgeCategory = "role" | "weapon" | "achievement" | "custom";

export interface BadgeCategoryDef {
  value: BadgeCategory;
  label: string;
  hint: string;
}

export const BADGE_CATEGORIES: BadgeCategoryDef[] = [
  { value: "role", label: "Role", hint: "Squad role — Captain, Supporter, Nader, Rusher, Sniper." },
  { value: "weapon", label: "Weapon", hint: "Weapon specialty — AR, SMG, Sniper, Shotgun, Pistol, LMG, Launcher." },
  { value: "achievement", label: "Achievement", hint: "Milestone or accolade badge." },
  { value: "custom", label: "Custom", hint: "Anything else — club tags, community titles, and more." },
];

export type BadgeTone =
  | "gold"
  | "silver"
  | "bronze"
  | "crimson"
  | "teal"
  | "violet"
  | "magenta"
  | "cyan"
  | "ember"
  | "lime";

/**
 * Tone colours resolve to CSS custom properties (declared in `globals.css` for
 * both light and dark mode) so badge chips stay high-contrast in either theme
 * instead of fading into a light background.
 */
const tone = (name: BadgeTone): { fg: string; border: string; bg: string } => ({
  fg: `var(--badge-${name}-fg)`,
  border: `var(--badge-${name}-border)`,
  bg: `var(--badge-${name}-bg)`,
});

export const BADGE_TONES: Record<BadgeTone, { label: string; fg: string; border: string; bg: string }> = {
  gold: { label: "Gold", ...tone("gold") },
  silver: { label: "Silver", ...tone("silver") },
  bronze: { label: "Bronze", ...tone("bronze") },
  crimson: { label: "Crimson", ...tone("crimson") },
  teal: { label: "Teal", ...tone("teal") },
  violet: { label: "Violet", ...tone("violet") },
  magenta: { label: "Magenta", ...tone("magenta") },
  cyan: { label: "Cyan", ...tone("cyan") },
  ember: { label: "Ember", ...tone("ember") },
  lime: { label: "Lime", ...tone("lime") },
};

export const BADGE_TONE_VALUES = Object.keys(BADGE_TONES) as [BadgeTone, ...BadgeTone[]];

/** Built-in weapon glyph keys rendered as inline SVG (lucide has no firearms). */
export const WEAPON_ICON_KEYS = [
  "weapon-sniper",
  "weapon-ar",
  "weapon-smg",
  "weapon-shotgun",
  "weapon-pistol",
  "weapon-lmg",
  "weapon-launcher",
] as const;

export const WEAPON_ICON_LABELS: Record<string, string> = {
  "weapon-sniper": "Sniper Rifle",
  "weapon-ar": "Assault Rifle",
  "weapon-smg": "SMG",
  "weapon-shotgun": "Shotgun",
  "weapon-pistol": "Pistol",
  "weapon-lmg": "LMG",
  "weapon-launcher": "Launcher",
};

/** lucide glyph keys an admin can pick for a badge. */
export const LUCIDE_ICON_KEYS = [
  "crown",
  "shield",
  "bomb",
  "zap",
  "crosshair",
  "star",
  "award",
  "trophy",
  "medal",
  "flame",
  "target",
  "swords",
  "sparkles",
  "users",
  "heart-handshake",
  "rocket",
  "skull",
  "ghost",
  "gem",
  "compass",
  "anchor",
  "ruler",
  "badge-check",
] as const;

export const BADGE_ICON_KEYS: Array<{ value: string; label: string }> = [
  ...LUCIDE_ICON_KEYS.map((k) => ({
    value: k,
    label: k.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
  })),
  ...WEAPON_ICON_KEYS.map((k) => ({ value: k, label: WEAPON_ICON_LABELS[k] ?? k })),
];

export const BADGE_ICON_KEY_VALUES = BADGE_ICON_KEYS.map((k) => k.value) as [string, ...string[]];

export function isWeaponIcon(key: string | null | undefined): boolean {
  return Boolean(key) && (WEAPON_ICON_KEYS as readonly string[]).includes(key as string);
}

export function getBadgeCategory(value: string | null | undefined): BadgeCategoryDef {
  return BADGE_CATEGORIES.find((c) => c.value === value) ?? BADGE_CATEGORIES[3]!;
}

export function getBadgeTone(value: string | null | undefined) {
  return BADGE_TONES[(value as BadgeTone) ?? "gold"] ?? BADGE_TONES.gold;
}
