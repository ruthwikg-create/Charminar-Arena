import { z } from "zod";
import { formatKdRatio } from "@/lib/player-meta";
import type { PublicPlayer, Team } from "@/lib/types";

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

export const CARD_FRONT_FONTS = [
  {
    value: "big-shoulders",
    label: "Big Shoulders (Default — Ultra-Condensed)",
    cssVar: "var(--font-card-front)",
    canvasFamily: "Big Shoulders",
    teamWeight: 900,
    footerWeight: 700,
  },
  {
    value: "antonio",
    label: "Antonio (Tall Condensed)",
    cssVar: "var(--font-card-antonio)",
    canvasFamily: "Antonio",
    teamWeight: 700,
    footerWeight: 600,
  },
  {
    value: "six-caps",
    label: "Six Caps (Extreme Narrow)",
    cssVar: "var(--font-card-six-caps)",
    canvasFamily: "Six Caps",
    teamWeight: 400,
    footerWeight: 400,
  },
] as const;

export const CARD_BACK_FONTS = [
  {
    value: "montserrat",
    label: "Montserrat (Default — Geometric Bold)",
    cssVar: "var(--font-card-back)",
    canvasFamily: "Montserrat",
  },
] as const;

export type CardFrontFontId = (typeof CARD_FRONT_FONTS)[number]["value"];
export type CardBackFontId = (typeof CARD_BACK_FONTS)[number]["value"];

export interface PlayerCardInfoRow {
  label: string;
  value: string;
}

export interface PlayerCardStatItem {
  label: string;
  value: string;
}

export interface PlayerCardFrontConfig {
  bgColor: string;
  bgImageUrl: string | null;
  showEnergyStreaks: boolean;
  showWatermark: boolean;
  watermarkUrl: string | null;
  watermarkOpacity: number;
  showLogo: boolean;
  teamLogoUrl: string | null;
  logoSize: number;
  logoX: number;
  logoY: number;
  logoBgColor: string;
  logoBorderColor: string;
  logoRadius: number;
  logoPadding: number;
  showTeamName: boolean;
  teamNameText: string | null;
  teamNameColor: string;
  teamNameSize: number;
  teamNameY: number;
  teamNameLetterSpacing: number;
  teamNameOpacity: number;
  portraitUrl: string | null;
  portraitFit: "contain" | "cover";
  portraitScale: number;
  portraitX: number;
  portraitY: number;
  showFooter: boolean;
  footerNameText: string | null;
  footerBgColor: string;
  footerTextColor: string;
  footerTextSize: number;
  footerLetterSpacing: number;
  footerHeight: number;
}

export interface PlayerCardBackConfig {
  bgColor: string;
  bgImageUrl: string | null;
  showEnergyStreaks: boolean;
  showLogo: boolean;
  teamLogoUrl: string | null;
  logoSize: number;
  logoBgColor: string;
  logoBorderColor: string;
  logoRadius: number;
  logoPadding: number;
  headerLabel: string;
  headerLabelColor: string;
  headerLabelSize: number;
  playerNameText: string | null;
  playerNameColor: string;
  playerNameSize: number;
  dividerColor: string;
  infoRows: PlayerCardInfoRow[] | null;
  stats: PlayerCardStatItem[] | null;
  statCardBg: string;
  statAccentColor: string;
  statValueColor: string;
  showFooter: boolean;
  footerNameText: string | null;
  footerBgColor: string;
  footerTextColor: string;
  footerTextSize: number;
  footerLetterSpacing: number;
  footerHeight: number;
}

export interface PlayerCardConfig {
  enabled: boolean;
  frontFont: CardFrontFontId;
  backFont: CardBackFontId;
  accentColor: string;
  front: PlayerCardFrontConfig;
  back: PlayerCardBackConfig;
}

/** Fully hydrated card ready for both React preview and 1080×1350 Canvas export. */
export interface ResolvedPlayerCard {
  enabled: boolean;
  frontFont: CardFrontFontId;
  backFont: CardBackFontId;
  accentColor: string;
  front: Omit<PlayerCardFrontConfig, "teamNameText" | "footerNameText"> & {
    teamNameText: string;
    footerNameText: string;
  };
  back: Omit<PlayerCardBackConfig, "playerNameText" | "footerNameText" | "infoRows" | "stats"> & {
    playerNameText: string;
    footerNameText: string;
    infoRows: PlayerCardInfoRow[];
    stats: PlayerCardStatItem[];
  };
  meta: {
    playerId: string;
    handle: string;
    displayName: string;
    teamId: string | null;
    teamName: string | null;
    teamTag: string | null;
    teamLogoUrl: string | null;
    teamRole: string | null;
    customized: boolean;
  };
}

const safeCardImageUrl = z
  .string()
  .trim()
  .max(600)
  .refine(
    (v) =>
      v === "" ||
      (v.startsWith("/") && !v.startsWith("//")) ||
      v.startsWith("https://") ||
      v.startsWith("http://"),
    "Must be a relative path or http(s) URL.",
  )
  .nullable()
  .optional()
  .transform((v) => (v && v.trim() ? v.trim() : null));

const safeColor = (fallback: string) =>
  z
    .string()
    .trim()
    .max(40)
    .refine(
      (v) =>
        /^#[0-9a-fA-F]{3,8}$/.test(v) ||
        /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/.test(v) ||
        v === "transparent",
      "Use a valid hex, rgb(), rgba(), or transparent color.",
    )
    .default(fallback);

export const DEFAULT_CARD_ACCENT = "#f5a623";

export const DEFAULT_FRONT_CONFIG: PlayerCardFrontConfig = {
  bgColor: "#050402",
  bgImageUrl: null,
  showEnergyStreaks: true,
  showWatermark: true,
  watermarkUrl: null,
  watermarkOpacity: 0.12,
  showLogo: true,
  teamLogoUrl: null,
  logoSize: 108,
  logoX: 0,
  logoY: 38,
  logoBgColor: "#0a0a0b",
  logoBorderColor: "rgba(255,255,255,0.08)",
  logoRadius: 24,
  logoPadding: 14,
  showTeamName: true,
  teamNameText: null,
  teamNameColor: "#ffffff",
  teamNameSize: 390,
  teamNameY: 165,
  teamNameLetterSpacing: -2,
  teamNameOpacity: 1,
  portraitUrl: null,
  portraitFit: "contain",
  portraitScale: 1,
  portraitX: 0,
  portraitY: 0,
  showFooter: true,
  footerNameText: null,
  footerBgColor: "#000000",
  footerTextColor: "#ffffff",
  footerTextSize: 78,
  footerLetterSpacing: 4,
  footerHeight: 112,
};

export const DEFAULT_BACK_CONFIG: PlayerCardBackConfig = {
  bgColor: "#050402",
  bgImageUrl: null,
  showEnergyStreaks: true,
  showLogo: true,
  teamLogoUrl: null,
  logoSize: 116,
  logoBgColor: "#0a0a0b",
  logoBorderColor: "rgba(255,255,255,0.08)",
  logoRadius: 24,
  logoPadding: 14,
  headerLabel: "PLAYER CARD",
  headerLabelColor: DEFAULT_CARD_ACCENT,
  headerLabelSize: 30,
  playerNameText: null,
  playerNameColor: "#ffffff",
  playerNameSize: 102,
  dividerColor: DEFAULT_CARD_ACCENT,
  infoRows: null,
  stats: null,
  statCardBg: "rgba(8,6,4,0.86)",
  statAccentColor: DEFAULT_CARD_ACCENT,
  statValueColor: "#ffffff",
  showFooter: true,
  footerNameText: null,
  footerBgColor: "#000000",
  footerTextColor: "#ffffff",
  footerTextSize: 34,
  footerLetterSpacing: 4,
  footerHeight: 74,
};

export const DEFAULT_PLAYER_CARD_CONFIG: PlayerCardConfig = {
  enabled: true,
  frontFont: "big-shoulders",
  backFont: "montserrat",
  accentColor: DEFAULT_CARD_ACCENT,
  front: { ...DEFAULT_FRONT_CONFIG },
  back: { ...DEFAULT_BACK_CONFIG },
};

const infoRowSchema = z.object({
  label: z.string().trim().max(32).default(""),
  value: z.string().trim().max(80).default(""),
});

const statItemSchema = z.object({
  label: z.string().trim().max(32).default(""),
  value: z.string().trim().max(24).default(""),
});

export const playerCardFrontSchema = z.object({
  bgColor: safeColor(DEFAULT_FRONT_CONFIG.bgColor),
  bgImageUrl: safeCardImageUrl,
  showEnergyStreaks: z.boolean().default(DEFAULT_FRONT_CONFIG.showEnergyStreaks),
  showWatermark: z.boolean().default(DEFAULT_FRONT_CONFIG.showWatermark),
  watermarkUrl: safeCardImageUrl,
  watermarkOpacity: z.coerce.number().min(0).max(0.6).default(DEFAULT_FRONT_CONFIG.watermarkOpacity),
  showLogo: z.boolean().default(DEFAULT_FRONT_CONFIG.showLogo),
  teamLogoUrl: safeCardImageUrl,
  logoSize: z.coerce.number().min(48).max(240).default(DEFAULT_FRONT_CONFIG.logoSize),
  logoX: z.coerce.number().min(-420).max(420).default(DEFAULT_FRONT_CONFIG.logoX),
  logoY: z.coerce.number().min(0).max(500).default(DEFAULT_FRONT_CONFIG.logoY),
  logoBgColor: safeColor(DEFAULT_FRONT_CONFIG.logoBgColor),
  logoBorderColor: safeColor(DEFAULT_FRONT_CONFIG.logoBorderColor),
  logoRadius: z.coerce.number().min(0).max(120).default(DEFAULT_FRONT_CONFIG.logoRadius),
  logoPadding: z.coerce.number().min(0).max(48).default(DEFAULT_FRONT_CONFIG.logoPadding),
  showTeamName: z.boolean().default(DEFAULT_FRONT_CONFIG.showTeamName),
  teamNameText: z.string().trim().max(40).nullable().optional().transform((v) => (v === undefined ? null : v)),
  teamNameColor: safeColor(DEFAULT_FRONT_CONFIG.teamNameColor),
  teamNameSize: z.coerce.number().min(100).max(560).default(DEFAULT_FRONT_CONFIG.teamNameSize),
  teamNameY: z.coerce.number().min(0).max(760).default(DEFAULT_FRONT_CONFIG.teamNameY),
  teamNameLetterSpacing: z.coerce.number().min(-18).max(30).default(DEFAULT_FRONT_CONFIG.teamNameLetterSpacing),
  teamNameOpacity: z.coerce.number().min(0.1).max(1).default(DEFAULT_FRONT_CONFIG.teamNameOpacity),
  portraitUrl: safeCardImageUrl,
  portraitFit: z.enum(["contain", "cover"]).default(DEFAULT_FRONT_CONFIG.portraitFit),
  portraitScale: z.coerce.number().min(0.5).max(2.2).default(DEFAULT_FRONT_CONFIG.portraitScale),
  portraitX: z.coerce.number().min(-400).max(400).default(DEFAULT_FRONT_CONFIG.portraitX),
  portraitY: z.coerce.number().min(-400).max(400).default(DEFAULT_FRONT_CONFIG.portraitY),
  showFooter: z.boolean().default(DEFAULT_FRONT_CONFIG.showFooter),
  footerNameText: z.string().trim().max(48).nullable().optional().transform((v) => (v === undefined ? null : v)),
  footerBgColor: safeColor(DEFAULT_FRONT_CONFIG.footerBgColor),
  footerTextColor: safeColor(DEFAULT_FRONT_CONFIG.footerTextColor),
  footerTextSize: z.coerce.number().min(32).max(120).default(DEFAULT_FRONT_CONFIG.footerTextSize),
  footerLetterSpacing: z.coerce.number().min(-4).max(20).default(DEFAULT_FRONT_CONFIG.footerLetterSpacing),
  footerHeight: z.coerce.number().min(60).max(200).default(DEFAULT_FRONT_CONFIG.footerHeight),
});

export const playerCardBackSchema = z.object({
  bgColor: safeColor(DEFAULT_BACK_CONFIG.bgColor),
  bgImageUrl: safeCardImageUrl,
  showEnergyStreaks: z.boolean().default(DEFAULT_BACK_CONFIG.showEnergyStreaks),
  showLogo: z.boolean().default(DEFAULT_BACK_CONFIG.showLogo),
  teamLogoUrl: safeCardImageUrl,
  logoSize: z.coerce.number().min(48).max(220).default(DEFAULT_BACK_CONFIG.logoSize),
  logoBgColor: safeColor(DEFAULT_BACK_CONFIG.logoBgColor),
  logoBorderColor: safeColor(DEFAULT_BACK_CONFIG.logoBorderColor),
  logoRadius: z.coerce.number().min(0).max(110).default(DEFAULT_BACK_CONFIG.logoRadius),
  logoPadding: z.coerce.number().min(0).max(48).default(DEFAULT_BACK_CONFIG.logoPadding),
  headerLabel: z.string().trim().max(32).default(DEFAULT_BACK_CONFIG.headerLabel),
  headerLabelColor: safeColor(DEFAULT_BACK_CONFIG.headerLabelColor),
  headerLabelSize: z.coerce.number().min(16).max(54).default(DEFAULT_BACK_CONFIG.headerLabelSize),
  playerNameText: z.string().trim().max(48).nullable().optional().transform((v) => (v === undefined ? null : v)),
  playerNameColor: safeColor(DEFAULT_BACK_CONFIG.playerNameColor),
  playerNameSize: z.coerce.number().min(42).max(160).default(DEFAULT_BACK_CONFIG.playerNameSize),
  dividerColor: safeColor(DEFAULT_BACK_CONFIG.dividerColor),
  infoRows: z.array(infoRowSchema).max(8).nullable().optional().transform((v) => (v === undefined ? null : v)),
  stats: z.array(statItemSchema).max(9).nullable().optional().transform((v) => (v === undefined ? null : v)),
  statCardBg: safeColor(DEFAULT_BACK_CONFIG.statCardBg),
  statAccentColor: safeColor(DEFAULT_BACK_CONFIG.statAccentColor),
  statValueColor: safeColor(DEFAULT_BACK_CONFIG.statValueColor),
  showFooter: z.boolean().default(DEFAULT_BACK_CONFIG.showFooter),
  footerNameText: z.string().trim().max(48).nullable().optional().transform((v) => (v === undefined ? null : v)),
  footerBgColor: safeColor(DEFAULT_BACK_CONFIG.footerBgColor),
  footerTextColor: safeColor(DEFAULT_BACK_CONFIG.footerTextColor),
  footerTextSize: z.coerce.number().min(18).max(68).default(DEFAULT_BACK_CONFIG.footerTextSize),
  footerLetterSpacing: z.coerce.number().min(-2).max(16).default(DEFAULT_BACK_CONFIG.footerLetterSpacing),
  footerHeight: z.coerce.number().min(44).max(150).default(DEFAULT_BACK_CONFIG.footerHeight),
});

export const playerCardConfigSchema = z.object({
  enabled: z.boolean().default(true),
  frontFont: z.enum(["big-shoulders", "antonio", "six-caps"]).default("big-shoulders"),
  backFont: z.enum(["montserrat"]).default("montserrat"),
  accentColor: safeColor(DEFAULT_CARD_ACCENT),
  front: playerCardFrontSchema.default(() => ({ ...DEFAULT_FRONT_CONFIG })),
  back: playerCardBackSchema.default(() => ({ ...DEFAULT_BACK_CONFIG })),
});

export function getFrontFontMeta(id: CardFrontFontId) {
  return CARD_FRONT_FONTS.find((f) => f.value === id) ?? CARD_FRONT_FONTS[0];
}

export function getBackFontMeta(id: CardBackFontId) {
  return CARD_BACK_FONTS.find((f) => f.value === id) ?? CARD_BACK_FONTS[0];
}

/** Extract sanitized card config from `players.in_game_ids.player_card`. */
export function extractPlayerCard(inGameIds: unknown): PlayerCardConfig | null {
  if (!inGameIds || typeof inGameIds !== "object" || Array.isArray(inGameIds)) return null;
  const raw = (inGameIds as Record<string, unknown>).player_card;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const parsed = playerCardConfigSchema.safeParse(raw);
  if (!parsed.success) return null;
  return parsed.data;
}

/** Store or remove `player_card` inside `players.in_game_ids` without touching game IDs or player meta. */
export function mergePlayerCard(
  existingInGameIds: unknown,
  config: PlayerCardConfig | null,
): Record<string, unknown> {
  const base: Record<string, unknown> =
    existingInGameIds &&
    typeof existingInGameIds === "object" &&
    !Array.isArray(existingInGameIds)
      ? { ...(existingInGameIds as Record<string, unknown>) }
      : {};
  if (config) {
    base.player_card = config;
  } else {
    delete base.player_card;
  }
  return base;
}

function extractSocialLabel(player: Pick<PublicPlayer, "handle" | "instagram_url" | "x_url" | "discord_handle">): string {
  const pickHandleFromUrl = (url: string | null) => {
    if (!url) return null;
    try {
      const parsed = new URL(url);
      const seg = parsed.pathname.split("/").filter(Boolean)[0];
      if (!seg) return null;
      return seg.startsWith("@") ? seg : `@${seg}`;
    } catch {
      return null;
    }
  };
  return (
    pickHandleFromUrl(player.instagram_url) ??
    pickHandleFromUrl(player.x_url) ??
    (player.discord_handle ? `@${player.discord_handle.replace(/^@+/, "")}` : null) ??
    `@${player.handle}`
  );
}

function buildDefaultRoleLabel(
  player: Pick<PublicPlayer, "play_role">,
  teamRole: string | null,
): string {
  if (teamRole === "captain") return "TEAM CAPTAIN";
  if (teamRole === "sub") return "SUBSTITUTE";
  if (player.play_role && player.play_role.trim()) return player.play_role.trim().toUpperCase();
  return "PLAYER";
}

function buildDefaultPlayerCardName(
  player: Pick<PublicPlayer, "display_name" | "in_game_name">,
  team: Pick<Team, "tag"> | null,
): string {
  const baseName = (player.in_game_name || player.display_name || "PLAYER").trim().toUpperCase();
  const tag = team?.tag?.trim().toUpperCase() ?? "";
  if (tag && !baseName.startsWith(tag)) {
    return `${tag} ${baseName}`;
  }
  return baseName;
}

export function buildDefaultInfoRows(
  player: Pick<PublicPlayer, "handle" | "in_game_id" | "play_role" | "instagram_url" | "x_url" | "discord_handle">,
  team: Pick<Team, "name"> | null,
  teamRole: string | null,
): PlayerCardInfoRow[] {
  return [
    { label: "ROLE", value: buildDefaultRoleLabel(player, teamRole) },
    { label: "IGN ID", value: player.in_game_id?.trim() || "[IGN ID]" },
    { label: "SOCIAL", value: extractSocialLabel(player) },
    { label: "TEAM", value: (team?.name || "FREE AGENT").toUpperCase() },
  ];
}

export function buildDefaultStats(
  player: Pick<PublicPlayer, "kills" | "deaths" | "wins">,
): PlayerCardStatItem[] {
  const kdRaw = formatKdRatio(player.kills, player.deaths);
  const kdText = kdRaw === "—" ? "0.00" : kdRaw;
  const winsNum = Math.max(0, Number(player.wins ?? 0));
  return [
    { label: "AGE", value: "00" },
    { label: "K/D RATIO", value: kdText },
    { label: "AVG DAMAGE", value: "000" },
    { label: "HEADSHOT RATE", value: "00%" },
    { label: "WINS", value: String(winsNum).padStart(2, "0") },
    { label: "MVPS", value: "00" },
  ];
}

/**
 * Resolves a player's official card (front + back) by merging any admin-saved
 * overrides with live defaults from the player profile and linked team.
 */
export function resolvePlayerCard(params: {
  player: Pick<
    PublicPlayer,
    | "id"
    | "handle"
    | "display_name"
    | "avatar_url"
    | "in_game_name"
    | "in_game_id"
    | "play_role"
    | "kills"
    | "deaths"
    | "wins"
    | "instagram_url"
    | "x_url"
    | "discord_handle"
  >;
  team: Pick<Team, "id" | "name" | "tag" | "logo_url"> | null;
  teamRole: string | null;
  config: PlayerCardConfig | null;
}): ResolvedPlayerCard {
  const { player, team, teamRole, config } = params;
  const cfg = config ?? DEFAULT_PLAYER_CARD_CONFIG;
  const defaultCardName = buildDefaultPlayerCardName(player, team);
  const defaultTeamName = (team?.name || "CHARMINAR").toUpperCase();
  const frontLogo = cfg.front.teamLogoUrl ?? team?.logo_url ?? null;
  const backLogo = cfg.back.teamLogoUrl ?? frontLogo;
  const frontFooterText =
    cfg.front.footerNameText !== null && cfg.front.footerNameText !== ""
      ? cfg.front.footerNameText
      : defaultCardName;
  const backMainName =
    cfg.back.playerNameText !== null && cfg.back.playerNameText !== ""
      ? cfg.back.playerNameText
      : frontFooterText.replace(/!+$/, "");
  const backFooterText =
    cfg.back.footerNameText !== null && cfg.back.footerNameText !== ""
      ? cfg.back.footerNameText
      : frontFooterText;

  return {
    enabled: cfg.enabled,
    frontFont: cfg.frontFont,
    backFont: cfg.backFont,
    accentColor: cfg.accentColor,
    front: {
      ...cfg.front,
      teamLogoUrl: frontLogo,
      watermarkUrl: cfg.front.watermarkUrl ?? frontLogo,
      portraitUrl: cfg.front.portraitUrl ?? player.avatar_url ?? null,
      teamNameText:
        cfg.front.teamNameText !== null && cfg.front.teamNameText !== ""
          ? cfg.front.teamNameText
          : defaultTeamName,
      footerNameText: frontFooterText,
    },
    back: {
      ...cfg.back,
      teamLogoUrl: backLogo,
      playerNameText: backMainName,
      footerNameText: backFooterText,
      infoRows:
        cfg.back.infoRows && cfg.back.infoRows.length > 0
          ? cfg.back.infoRows
          : buildDefaultInfoRows(player, team, teamRole),
      stats:
        cfg.back.stats && cfg.back.stats.length > 0
          ? cfg.back.stats
          : buildDefaultStats(player),
    },
    meta: {
      playerId: player.id,
      handle: player.handle,
      displayName: player.display_name,
      teamId: team?.id ?? null,
      teamName: team?.name ?? null,
      teamTag: team?.tag ?? null,
      teamLogoUrl: team?.logo_url ?? null,
      teamRole,
      customized: config !== null,
    },
  };
}
