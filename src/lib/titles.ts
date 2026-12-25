/**
 * Special title catalog.
 *
 * A title is a short, prestigious label shown under a player's name on their
 * profile — e.g. "Charminar Arena Admin". It is stored on `players.title` as a
 * slug and rendered from this catalog so the artwork/colour stays consistent.
 *
 * Titles flagged `staffOnly` can only be chosen by admins / sub-admins; the
 * rest are awarded/assigned by staff (via the admin panel) but a staff member
 * may also pick any of them for their own profile.
 */

import type { BadgeTone } from "@/lib/badges";

export interface SpecialTitleDef {
  value: string;
  label: string;
  /** Reuses the badge tone palette so the chip matches the rest of the UI. */
  tone: BadgeTone;
  /** Only staff may self-assign this title. */
  staffOnly: boolean;
  hint?: string;
}

export const SPECIAL_TITLES: SpecialTitleDef[] = [
  {
    value: "charminar-arena-admin",
    label: "Charminar Arena Admin",
    tone: "gold",
    staffOnly: true,
    hint: "The platform's own admin title.",
  },
  { value: "founder", label: "Founder", tone: "crimson", staffOnly: true },
  { value: "head-admin", label: "Head Admin", tone: "gold", staffOnly: true },
  { value: "tournament-director", label: "Tournament Director", tone: "cyan", staffOnly: true },
  { value: "arena-manager", label: "Arena Manager", tone: "teal", staffOnly: true },
  { value: "head-marshal", label: "Head Marshal", tone: "violet", staffOnly: true },
  { value: "community-legend", label: "Community Legend", tone: "magenta", staffOnly: false },
  { value: "arena-champion", label: "Arena Champion", tone: "gold", staffOnly: false },
  { value: "founding-member", label: "Founding Member", tone: "silver", staffOnly: false },
  { value: "sharp-eye", label: "Sharp Eye", tone: "bronze", staffOnly: false },
];

/** Default title pre-selected for staff who have not chosen one yet. */
export const DEFAULT_ADMIN_TITLE = "charminar-arena-admin";

export const SPECIAL_TITLE_VALUES = SPECIAL_TITLES.map((t) => t.value) as [string, ...string[]];

export function getSpecialTitle(value: string | null | undefined): SpecialTitleDef | null {
  if (!value) return null;
  return SPECIAL_TITLES.find((t) => t.value === value) ?? null;
}

/** Resolve a stored title slug to its display label (null when unknown/empty). */
export function getTitleLabel(value: string | null | undefined): string | null {
  const resolved = resolvePlayerTitle(value);
  return resolved?.label ?? null;
}

/**
 * Resolve either a curated catalog title slug OR a custom title typed by an
 * admin in the Admin Desk so both render consistently on public player profiles.
 */
export function resolvePlayerTitle(value: string | null | undefined): SpecialTitleDef | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const catalog = getSpecialTitle(trimmed);
  if (catalog) return catalog;
  return {
    value: trimmed,
    label: trimmed,
    tone: "gold",
    staffOnly: false,
  };
}

/** Titles a given role is allowed to self-assign. */
export function titlesForRole(isStaff: boolean): SpecialTitleDef[] {
  return isStaff ? SPECIAL_TITLES : [];
}
