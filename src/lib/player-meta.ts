/**
 * Shared esports player metadata helpers.
 *
 * `play_role`, `tags`, and `wins` live cleanly inside the existing
 * `players.in_game_ids` JSONB column (while preserving any game-ID keys
 * like `{ "bgmi": "5501122334" }`). This works immediately with the live
 * database without requiring a destructive migration or risking PGRST204.
 *
 * Access rules (enforced strictly in server API routes):
 * - Players may update their own `play_role` via `PATCH /api/profile`.
 * - Only Admins/authorized staff may update `tags`, `wins`, `title`,
 *   `matches_played`, `kills`, and `deaths` via `/api/admin/players`.
 */

export const PLAYER_ROLE_OPTIONS = [
  { value: "IGL", label: "IGL (In-Game Leader)" },
  { value: "Assaulter", label: "Assaulter" },
  { value: "Entry Fragger", label: "Entry Fragger" },
  { value: "Rusher", label: "Rusher" },
  { value: "Sniper", label: "Sniper" },
  { value: "Support", label: "Support" },
  { value: "Nader", label: "Nader (Utility)" },
  { value: "Scout", label: "Scout" },
  { value: "Flanker", label: "Flanker" },
  { value: "Flex", label: "Flex" },
  { value: "Lurker", label: "Lurker" },
  { value: "Healer", label: "Healer" },
  { value: "Strategist", label: "Strategist" },
  { value: "All-Rounder", label: "All-Rounder" },
] as const;

export const PLAYER_ROLE_VALUES = PLAYER_ROLE_OPTIONS.map((r) => r.value) as [
  string,
  ...string[],
];

export const PLAYER_ROLE_SET = new Set<string>(PLAYER_ROLE_VALUES);

export interface PlayerMeta {
  play_role: string | null;
  tags: string[];
  wins: number;
}

export function sanitizeTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const clean = String(item ?? "").trim().replace(/\s+/g, " ").slice(0, 32);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= 12) break;
  }
  return out;
}

export function sanitizeWins(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(100000, Math.floor(n));
}

export function sanitizePlayRole(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return PLAYER_ROLE_SET.has(trimmed) ? trimmed : null;
}

/** Extract sanitized public-safe metadata from `players.in_game_ids`. */
export function extractPlayerMeta(inGameIds: unknown): PlayerMeta {
  const obj =
    inGameIds && typeof inGameIds === "object" && !Array.isArray(inGameIds)
      ? (inGameIds as Record<string, unknown>)
      : {};
  const rawRole = typeof obj.play_role === "string" ? obj.play_role.trim().slice(0, 40) : "";
  return {
    play_role: rawRole || null,
    tags: sanitizeTags(obj.tags),
    wins: sanitizeWins(obj.wins),
  };
}

/** Merge metadata updates into existing `in_game_ids` without touching other keys. */
export function mergePlayerMeta(
  existingInGameIds: unknown,
  patch: {
    play_role?: string | null;
    tags?: string[] | null;
    wins?: number | null;
  },
): Record<string, unknown> {
  const base: Record<string, unknown> =
    existingInGameIds &&
    typeof existingInGameIds === "object" &&
    !Array.isArray(existingInGameIds)
      ? { ...(existingInGameIds as Record<string, unknown>) }
      : {};

  if (patch.play_role !== undefined) {
    const clean =
      typeof patch.play_role === "string" ? patch.play_role.trim().slice(0, 40) : "";
    if (clean) base.play_role = clean;
    else delete base.play_role;
  }

  if (patch.tags !== undefined) {
    const cleanTags = sanitizeTags(patch.tags);
    if (cleanTags.length > 0) base.tags = cleanTags;
    else delete base.tags;
  }

  if (patch.wins !== undefined) {
    base.wins = sanitizeWins(patch.wins);
  }

  return base;
}

/** Flatten `in_game_ids` metadata onto an admin player row so forms & tables read it directly. */
export function flattenAdminPlayerRow(
  row: Record<string, unknown>,
): Record<string, unknown> {
  const meta = extractPlayerMeta(row.in_game_ids);
  return {
    ...row,
    play_role: meta.play_role,
    tags: meta.tags,
    wins: meta.wins,
  };
}

/** Consistent K/D display across player cards, profiles, and admin tools. */
export function formatKdRatio(kills: number, deaths: number): string {
  const k = Math.max(0, Number(kills) || 0);
  const d = Math.max(0, Number(deaths) || 0);
  if (d > 0) return (k / d).toFixed(2);
  if (k > 0) return "∞";
  return "—";
}
