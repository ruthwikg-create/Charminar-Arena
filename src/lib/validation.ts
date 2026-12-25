import { z } from "zod";
import { parseYouTubeVideoId } from "@/lib/youtube";
import { PERMISSION_AREA_CATALOG, type PermissionArea } from "@/lib/permissions";
import { TROPHY_KINDS } from "@/lib/trophies";
import { CARD_THEME_VALUES } from "@/lib/card-themes";
import { SIGNATURE_FONT_VALUES } from "@/lib/signature-fonts";
import { BADGE_ICON_KEY_VALUES, BADGE_TONE_VALUES } from "@/lib/badges";

const uuidSchema = z.string().uuid();
const safeSlugSchema = z
  .string()
  .trim()
  .min(2)
  .max(90)
  .regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers, and hyphens only.");

const safePageKeySchema = z
  .string()
  .trim()
  .min(2)
  .max(90)
  .regex(/^[a-z0-9_-]+$/, "Use lowercase letters, numbers, hyphens, or underscores only.");

const safeImageUrl = z
  .string()
  .trim()
  .refine(
    (v) =>
      v === "" ||
      (v.startsWith("/") && !v.startsWith("//")) ||
      v.startsWith("https://") ||
      v.startsWith("http://"),
    "Must be a relative path or http(s) URL.",
  )
  .optional()
  .nullable();

const phoneSchema = z
  .string()
  .trim()
  .regex(/^[+]?[0-9\s\-]{10,15}$/, "Enter a valid 10-digit Indian phone number (with optional +91).");

/** Optional http(s) link (e.g. social profile URLs). Empty string / null passes. */
const safeOptionalUrl = z
  .string()
  .trim()
  .refine(
    (v) => v === "" || v.startsWith("https://") || v.startsWith("http://"),
    "Must be a valid http(s) link.",
  )
  .optional()
  .nullable();

/**
 * Unwraps ZodDefault / ZodOptional so PATCH schemas NEVER inject default values
 * for omitted fields (which previously caused unmigrated columns to fail with
 * PGRST204 and caused quick-toggles on news to reset `published` back to false!).
 */
function unwrapDefaults(schema: z.ZodTypeAny): z.ZodTypeAny {
  let cur: z.ZodTypeAny = schema;
  // Zod v4 exposes `unwrap()` on ZodDefault, ZodOptional, and ZodPrefault
  for (let i = 0; i < 6; i++) {
    const def = (cur as unknown as { _zod?: { def?: { type?: string; innerType?: z.ZodTypeAny } } })._zod?.def;
    if (!def) break;
    if (def.type === "default" || def.type === "prefault" || def.type === "optional") {
      if (def.innerType) {
        cur = def.innerType;
        continue;
      }
    }
    break;
  }
  return cur;
}

export function toPatchSchema<T extends z.ZodRawShape>(obj: z.ZodObject<T>) {
  const patchShape: Record<string, z.ZodTypeAny> = {};
  for (const [key, field] of Object.entries(obj.shape)) {
    patchShape[key] = unwrapDefaults(field as unknown as z.ZodTypeAny).optional();
  }
  return z.object(patchShape);
}

/** Optional nullable text that converts null to undefined or preserves null explicitly. */
const nullableTrimmed = (max: number) =>
  z.string().trim().max(max).nullable().optional();

export const memberInputSchema = z.object({
  in_game_name: z.string().trim().min(2).max(40),
  in_game_id: z.string().trim().min(3).max(40),
  player_id: z.string().uuid().optional().nullable(),
});

export const registrationSchema = z
  .object({
    tournament_id: uuidSchema,
    team_name: z.string().trim().min(2).max(50),
    captain_ign: z.string().trim().min(2).max(40),
    captain_in_game_id: z.string().trim().min(3).max(40),
    captain_phone: phoneSchema,
    members: z.array(memberInputSchema).max(3).default([]),
    is_minor_declared: z.boolean().default(false),
    guardian_consent: z.boolean().default(false),
    guardian_name: z.string().trim().max(80).optional().default(""),
    accepted_rules: z.literal(true, {
      message: "You must accept the tournament rules before registering.",
    }),
  })
  .superRefine((data, ctx) => {
    if (data.is_minor_declared && !data.guardian_consent) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["guardian_consent"],
        message: "Parent or guardian consent is required for players under 18.",
      });
    }
    if (data.is_minor_declared && data.guardian_name.trim().length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["guardian_name"],
        message: "Please enter the parent or guardian name.",
      });
    }
    const seenIds = new Set<string>([data.captain_in_game_id.toLowerCase()]);
    data.members.forEach((m, idx) => {
      const normalized = m.in_game_id.trim().toLowerCase();
      if (seenIds.has(normalized)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["members", idx, "in_game_id"],
          message: "Duplicate in-game ID inside the same registration.",
        });
      }
      seenIds.add(normalized);
    });
  });

export const contactSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  phone: z
    .string()
    .trim()
    .max(20)
    .optional()
    .default("")
    .refine((v) => v === "" || /^[+]?[0-9\s\-]{10,15}$/.test(v), "Invalid phone number."),
  subject: z.string().trim().min(3).max(120),
  message: z.string().trim().min(10).max(2000),
});

export const deletionRequestSchema = z.object({
  reason: z.string().trim().max(500).optional().default(""),
  confirm: z.literal(true, {
    message: "Please confirm you want to request account/data deletion.",
  }),
});

export const gameSchema = z.object({
  slug: safeSlugSchema,
  name: z.string().trim().min(2).max(80),
  short_name: z.string().trim().min(2).max(16),
  description: z.string().trim().max(500).nullable().default(""),
  minaret_index: z.coerce.number().int().min(0).max(3),
  accent_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  modes: z.array(z.enum(["solo", "duo", "squad"])).min(1),
  icon_url: safeImageUrl,
  active: z.boolean().default(true),
  sort_order: z.coerce.number().int().min(0).max(100).default(0),
});

export const tournamentSchema = z.object({
  slug: safeSlugSchema,
  title: z.string().trim().min(3).max(120),
  game_id: uuidSchema,
  mode: z.enum(["solo", "duo", "squad"]),
  status: z.enum(["draft", "registration_open", "closed", "live", "completed", "cancelled"]),
  format: z.enum(["battle_royale", "single_elimination", "hybrid"]),
  description: z.string().trim().max(3000).nullable().default(""),
  rules_md: z.string().trim().max(8000).nullable().default(""),
  eligibility_md: z.string().trim().max(4000).nullable().default(""),
  prize_pool_text: z.string().trim().max(80).nullable().default("TBA"),
  prize_breakdown: z
    .array(z.object({ place: z.string().trim().min(1).max(40), reward: z.string().trim().min(1).max(80) }))
    .max(32)
    .optional(),
  entry_fee: z.coerce.number().min(0).max(50000).default(0),
  venue_type: z.enum(["online", "lan", "hybrid"]).default("online"),
  venue_area: z.string().trim().min(2).max(160),
  banner_url: safeImageUrl,
  max_slots: z.coerce.number().int().min(2).max(256),
  registration_opens_at: z.string().optional().nullable(),
  registration_closes_at: z.string().optional().nullable(),
  starts_at: z.string().min(4),
  ends_at: z.string().optional().nullable(),
  points_rule_id: z.string().uuid().optional().nullable(),
  custom_kill_points: z.coerce.number().min(0).max(50).optional().nullable(),
  custom_placement_points: z.record(z.string(), z.coerce.number().min(0).max(100)).optional().nullable(),
  custom_tie_break_order: z
    .array(z.enum(["total_points", "wins", "placement_points", "kills", "best_placement"]))
    .optional()
    .nullable(),
  closed_reason: nullableTrimmed(240),
  waitlist_enabled: z.boolean().optional(),
  is_hidden: z.boolean().optional(),
  is_postponed: z.boolean().optional(),
  postponed_reason: nullableTrimmed(300),
  results_locked: z.boolean().optional(),
  results_published: z.boolean().optional(),
  season_id: z.string().uuid().optional().nullable(),
  series_name: z.string().trim().max(100).nullable().optional(),
  stage_label: z.string().trim().max(60).nullable().optional(),
  is_featured: z.boolean().optional(),
  sort_order: z.coerce.number().int().min(0).max(500).optional(),
});

export const matchSchema = z.object({
  tournament_id: uuidSchema,
  title: z.string().trim().min(2).max(120),
  stage: z.string().trim().min(2).max(60).default("Finals"),
  round_number: z.coerce.number().int().min(1).max(20).default(1),
  match_number: z.coerce.number().int().min(1).max(128).default(1),
  map_name: nullableTrimmed(60),
  mode: z.enum(["solo", "duo", "squad"]).default("squad"),
  status: z.enum(["scheduled", "live", "completed", "cancelled"]).default("scheduled"),
  starts_at: z.string().min(4),
  team_a_id: z.string().uuid().optional().nullable(),
  team_b_id: z.string().uuid().optional().nullable(),
  team_a_score: z.coerce.number().min(0).max(1000).optional().nullable(),
  team_b_score: z.coerce.number().min(0).max(1000).optional().nullable(),
  winner_team_id: z.string().uuid().optional().nullable(),
  stream_url: safeImageUrl,
  results_locked: z.boolean().optional(),
  results_published: z.boolean().optional(),
});

export const roomReleaseSchema = z.object({
  room_id: z.string().trim().min(2).max(64),
  room_password: z.string().trim().min(1).max(64),
  release: z.boolean().default(true),
  release_at: z.string().optional().nullable(),
  rules_reminder: z.string().trim().max(1000).optional().default(""),
  delivery_mode: z
    .enum(["include_credentials", "login_to_view"])
    .default("include_credentials"),
  send_email: z.boolean().default(true),
  recipient_scope: z.enum(["approved", "approved_and_pending"]).default("approved"),
});

export const scoreSchema = z.object({
  tournament_id: uuidSchema,
  match_id: uuidSchema,
  team_id: uuidSchema,
  placement: z.coerce.number().int().min(1).max(256),
  kills: z.coerce.number().int().min(0).max(200),
  bonus_points: z.coerce.number().min(-100).max(100).default(0),
  penalty_points: z.coerce.number().min(0).max(100).default(0),
  notes: z.string().trim().max(240).nullable().optional(),
  adjustment_reason: z.string().trim().max(300).nullable().optional(),
  is_locked: z.boolean().optional(),
  is_published: z.boolean().optional(),
});

export const pointsRuleSchema = z.object({
  name: z.string().trim().min(2).max(100),
  game_id: z.string().uuid().optional().nullable(),
  mode: z.enum(["solo", "duo", "squad"]).optional().nullable(),
  placement_points: z.record(z.string(), z.coerce.number().min(0).max(100)),
  kill_points: z.coerce.number().min(0).max(50),
  tie_break_order: z
    .array(z.enum(["total_points", "wins", "placement_points", "kills", "best_placement"]))
    .min(1),
  is_default: z.boolean().default(false),
});

export const registrationStatusSchema = z.object({
  status: z.enum(["pending", "approved", "rejected", "waitlisted", "withdrawn", "disqualified"]),
  review_note: z.string().trim().max(300).nullable().optional().default(""),
  notify_player: z.boolean().optional().default(true),
});

export const registrationReplacePlayerSchema = z.object({
  registration_player_id: z.string().uuid(),
  new_in_game_name: z.string().trim().min(2).max(40),
  new_in_game_id: z.string().trim().min(3).max(40),
  new_player_id: z.string().uuid().nullable().optional(),
  reason: z.string().trim().max(240).optional().default("Admin roster replacement"),
});

export const playerAdminSchema = z.object({
  handle: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[a-z0-9_-]+$/, "Use lowercase letters, numbers, hyphens, or underscores."),
  display_name: z.string().trim().min(2).max(80),
  email_private: z
    .string()
    .trim()
    .max(120)
    .nullable()
    .optional()
    .refine(
      (v) => !v || v === "" || z.string().email().safeParse(v).success,
      "Enter a valid email address.",
    ),
  phone_private: z
    .string()
    .trim()
    .max(20)
    .nullable()
    .optional()
    .refine(
      (v) => !v || v === "" || /^[+]?[0-9\s\-]{10,15}$/.test(v),
      "Enter a valid phone number.",
    ),
  bio: z.string().trim().max(500).nullable().default(""),
  primary_game_id: z.string().uuid().nullable().optional(),
  avatar_url: safeImageUrl,
  in_game_name: nullableTrimmed(40),
  in_game_id: nullableTrimmed(40),
  play_role: nullableTrimmed(40),
  tags: z.array(z.string().trim().min(1).max(32)).max(12).optional(),
  kills: z.coerce.number().int().min(0).max(1000000).default(0),
  deaths: z.coerce.number().int().min(0).max(1000000).default(0),
  matches_played: z.coerce.number().int().min(0).max(100000).default(0),
  wins: z.coerce.number().int().min(0).max(100000).optional(),
  instagram_url: safeOptionalUrl,
  youtube_url: safeOptionalUrl,
  x_url: safeOptionalUrl,
  discord_handle: nullableTrimmed(60),
  twitch_url: safeOptionalUrl,
  signature: nullableTrimmed(120),
  signature_url: safeImageUrl,
  card_theme: z.enum(CARD_THEME_VALUES).default("default"),
  signature_font: z.enum(SIGNATURE_FONT_VALUES).default("classic"),
  title: nullableTrimmed(60),
  is_minor: z.boolean().optional(),
  guardian_consent: z.boolean().optional(),
  guardian_name: nullableTrimmed(80),
});

export const suspensionSchema = z.object({
  reason: z.string().trim().min(3, "Please provide a suspension reason.").max(400),
  is_permanent: z.boolean().default(false),
  duration_hours: z.coerce.number().int().min(1).max(24 * 365 * 5).optional().nullable(),
  ends_at: z.string().optional().nullable(),
  send_email: z.boolean().optional().default(true),
});

export const teamMemberSchema = z.object({
  player_id: z.string().uuid(),
  in_game_name: z.string().trim().min(2).max(40),
  in_game_id: z.string().trim().min(2).max(40),
  role: z.enum(["captain", "member", "sub"]).default("member"),
});

export const teamMergeSchema = z.object({
  source_team_id: z.string().uuid(),
  target_team_id: z.string().uuid(),
});

export const tournamentCancelSchema = z.object({
  reason: z.string().trim().min(3).max(400),
  notify_players: z.boolean().default(true),
});

export const tournamentPostponeSchema = z.object({
  new_starts_at: z.string().min(4),
  new_ends_at: z.string().optional().nullable(),
  reason: z.string().trim().min(3).max(400),
  notify_players: z.boolean().default(true),
});

export const newsSchema = z.object({
  slug: safeSlugSchema,
  title: z.string().trim().min(3).max(160),
  excerpt: z.string().trim().max(400).nullable().default(""),
  body_md: z.string().trim().min(3).max(20000),
  cover_url: safeImageUrl,
  category: z.string().trim().min(2).max(40).default("Announcement"),
  published: z.boolean().default(false),
  is_featured: z.boolean().optional(),
  is_visible: z.boolean().optional(),
  sort_order: z.coerce.number().int().min(0).max(500).optional(),
  publish_status: z.enum(["draft", "published"]).optional(),
  related_tags: z.array(z.string().trim().min(1).max(32)).max(8).optional(),
  author_name: z.string().trim().min(2).max(80).default("Charminar Arena Desk"),
});

export const gallerySchema = z.object({
  album_slug: safeSlugSchema,
  album_title: z.string().trim().min(2).max(100),
  tournament_id: z.string().uuid().optional().nullable(),
  title: z.string().trim().min(2).max(120),
  caption: z.string().trim().max(300).nullable().default(""),
  image_url: z.string().trim().min(1),
  alt_text: z.string().trim().min(3).max(200),
  sort_order: z.coerce.number().int().min(0).max(500).default(0),
});

export const pageContentSchema = z.object({
  page_key: safePageKeySchema,
  title: z.string().trim().min(2).max(160),
  subtitle: z.string().trim().max(240).nullable().default(""),
  body: z.record(z.string(), z.unknown()).default({}),
});

export const teamSchema = z.object({
  slug: safeSlugSchema,
  name: z.string().trim().min(2).max(80),
  tag: z.string().trim().min(2).max(8),
  captain_player_id: z.string().uuid().optional().nullable(),
  primary_game_id: z.string().uuid().optional().nullable(),
  region: z.string().trim().min(2).max(60).default("Hyderabad"),
  bio: z.string().trim().max(500).nullable().default(""),
  logo_url: safeImageUrl,
  is_suspended: z.boolean().optional(),
  suspended_until: z.string().optional().nullable(),
  suspension_reason: nullableTrimmed(300),
});

const publishStatusSchema = z.enum(["draft", "published"]).default("published");
const safeLinkUrl = z
  .string()
  .trim()
  .refine(
    (v) =>
      v === "" ||
      v.startsWith("#") ||
      (v.startsWith("/") && !v.startsWith("//")) ||
      v.startsWith("https://") ||
      v.startsWith("http://"),
    "Must be an internal path, #anchor, or http(s) URL.",
  );

export const seasonSchema = z.object({
  slug: safeSlugSchema,
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(600).nullable().default(""),
  start_date: z.string().optional().nullable(),
  end_date: z.string().optional().nullable(),
  is_active: z.boolean().default(false),
  sort_order: z.coerce.number().int().min(0).max(500).default(0),
  is_visible: z.boolean().default(true),
  publish_status: publishStatusSchema,
});

export const homeBannerSchema = z.object({
  eyebrow: z.string().trim().max(80).nullable().default(""),
  headline: z.string().trim().min(2).max(120),
  subheadline: z.string().trim().max(260).nullable().default(""),
  image_url: safeLinkUrl,
  link_url: safeLinkUrl.optional().nullable(),
  cta_label: z.string().trim().min(1).max(40).default("Register now"),
  cta_url: safeLinkUrl.default("/tournaments"),
  secondary_cta_label: z.string().trim().max(40).optional().nullable(),
  secondary_cta_url: safeLinkUrl.optional().nullable(),
  sort_order: z.coerce.number().int().min(0).max(500).default(0),
  is_visible: z.boolean().default(true),
  publish_status: publishStatusSchema,
});

export const homeSectionSchema = z.object({
  section_key: safeSlugSchema,
  eyebrow: z.string().trim().max(80).nullable().default(""),
  title: z.string().trim().min(1).max(120),
  subtitle: z.string().trim().max(300).nullable().default(""),
  cta_label: z.string().trim().max(40).optional().nullable(),
  cta_href: safeLinkUrl.optional().nullable(),
  sort_order: z.coerce.number().int().min(0).max(500).default(0),
  is_visible: z.boolean().default(true),
  publish_status: publishStatusSchema,
  config: z.record(z.string(), z.unknown()).default({}),
});

export const partnerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  kind: z.enum(["partner_team", "sponsor"]).default("partner_team"),
  logo_url: safeImageUrl,
  badge_text: z.string().trim().max(12).nullable().default(""),
  link_url: safeLinkUrl.optional().nullable(),
  team_id: z.string().uuid().optional().nullable(),
  sort_order: z.coerce.number().int().min(0).max(500).default(0),
  is_visible: z.boolean().default(true),
  publish_status: publishStatusSchema,
});

export const seasonStandingSchema = z.object({
  season_id: z.string().uuid().optional().nullable(),
  game_id: z.string().uuid().optional().nullable(),
  series_name: z.string().trim().min(2).max(80).default("Charminar Crown"),
  team_id: z.string().uuid().optional().nullable(),
  team_name: z.string().trim().min(2).max(80),
  team_tag: z.string().trim().max(10).nullable().default(""),
  season_points: z.coerce.number().min(0).max(100000).default(0),
  matches_played: z.coerce.number().int().min(0).max(1000).default(0),
  wins: z.coerce.number().int().min(0).max(1000).default(0),
  kills: z.coerce.number().int().min(0).max(100000).default(0),
  sort_order: z.coerce.number().int().min(0).max(500).default(0),
  is_visible: z.boolean().default(true),
  publish_status: publishStatusSchema,
});

export const mediaVideoSchema = z.object({
  title: z.string().trim().min(2).max(140),
  description: z.string().trim().max(500).nullable().default(""),
  youtube_url: z
    .string()
    .trim()
    .refine((v) => parseYouTubeVideoId(v) !== null, {
      message: "Only valid HTTPS YouTube links (youtube.com or youtu.be) are allowed.",
    }),
  game_id: z.string().uuid().optional().nullable(),
  tournament_id: z.string().uuid().optional().nullable(),
  category: z.string().trim().min(2).max(40).default("Highlights"),
  published_at: z.string().optional().nullable(),
  sort_order: z.coerce.number().int().min(0).max(500).default(0),
  is_visible: z.boolean().default(true),
  publish_status: publishStatusSchema,
});

export const socialLinkSchema = z.object({
  platform: z.string().trim().min(1).max(32),
  label: z.string().trim().min(1).max(40),
  handle: z.string().trim().max(60).nullable().default(""),
  url: z.string().trim().url().refine((u) => u.startsWith("https://") || u.startsWith("http://")),
  sort_order: z.coerce.number().int().min(0).max(500).default(0),
  is_visible: z.boolean().default(true),
  publish_status: publishStatusSchema,
});

export const socialPostSchema = z.object({
  platform: z.string().trim().min(1).max(32),
  author_handle: z.string().trim().min(1).max(60),
  caption: z.string().trim().min(2).max(500),
  image_url: safeImageUrl,
  post_url: z.string().trim().url().refine((u) => u.startsWith("https://") || u.startsWith("http://")),
  posted_at: z.string().optional().nullable(),
  sort_order: z.coerce.number().int().min(0).max(500).default(0),
  is_visible: z.boolean().default(true),
  publish_status: publishStatusSchema,
});

export const siteNavSchema = z.object({
  location: z.enum(["header", "footer_arena", "footer_legal", "header_cta"]).default("header"),
  label: z.string().trim().min(1).max(40),
  href: safeLinkUrl,
  sort_order: z.coerce.number().int().min(0).max(500).default(0),
  is_visible: z.boolean().default(true),
  publish_status: publishStatusSchema,
});

export const legalPageSchema = z.object({
  slug: safeSlugSchema,
  title: z.string().trim().min(2).max(120),
  subtitle: z.string().trim().max(260).nullable().default(""),
  body_md: z.string().trim().min(3).max(30000),
  effective_date: z.string().trim().max(40).nullable().default("2026-12-01"),
  sort_order: z.coerce.number().int().min(0).max(500).default(0),
  is_visible: z.boolean().default(true),
  publish_status: publishStatusSchema,
});

export const announcementEmailSchema = z.object({
  tournament_id: z.string().uuid(),
  subject: z.string().trim().min(3).max(140),
  message: z.string().trim().min(10).max(4000),
  recipient_scope: z.enum(["approved", "approved_and_pending", "all"]).default("approved"),
});

export const bulkDeleteSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(100),
  reason: z.string().trim().max(240).optional().default(""),
});

const validAreaKeys = PERMISSION_AREA_CATALOG.map((m) => m.area) as [
  PermissionArea,
  ...PermissionArea[],
];

export const sponsorAdSchema = z.object({
  title: z.string().trim().min(2).max(100),
  label: z.enum(["Sponsored", "Ad"]).default("Sponsored"),
  copy_text: z.string().trim().max(180).optional().default(""),
  link_url: z
    .string()
    .trim()
    .url("Enter a valid https:// URL.")
    .refine((u) => {
      try {
        return new URL(u).protocol === "https:";
      } catch {
        return false;
      }
    }, "Sponsor and ad links must use HTTPS (https://) only."),
  image_url: safeImageUrl,
  cta_text: z.string().trim().min(1).max(32).default("Learn more"),
  placement: z.enum(["marquee", "banner"]).default("marquee"),
  starts_at: z.string().nullable().optional(),
  ends_at: z.string().nullable().optional(),
  is_active: z.boolean().default(true),
  sort_order: z.coerce.number().int().min(0).max(500).default(0),
});

export const trophySchema = z.object({
  player_id: z.string().uuid().optional().nullable(),
  team_id: z.string().uuid().optional().nullable(),
  title: z.string().trim().min(2).max(80),
  reason: z.string().trim().max(400).nullable().default(""),
  icon_key: z
    .enum(TROPHY_KINDS.map((k) => k.value) as [string, ...string[]])
    .default("champion"),
  count: z.coerce.number().int().min(1).max(99).default(1),
  sort_order: z.coerce.number().int().min(0).max(500).default(0),
  is_visible: z.boolean().default(true),
  publish_status: publishStatusSchema,
});

export const badgeSchema = z.object({
  slug: safeSlugSchema,
  label: z.string().trim().min(2).max(40),
  description: z.string().trim().max(400).nullable().default(""),
  category: z.enum(["role", "weapon", "achievement", "custom"]).default("custom"),
  icon_key: z.enum(BADGE_ICON_KEY_VALUES).default("award"),
  tone: z.enum(BADGE_TONE_VALUES).default("gold"),
  is_active: z.boolean().default(true),
  sort_order: z.coerce.number().int().min(0).max(500).default(0),
});

/** Grants a catalog badge to a player. Admin-only — players can only toggle `is_visible`. */
export const playerBadgeSchema = z.object({
  player_id: z.string().uuid(),
  badge_id: z.string().uuid(),
  is_visible: z.boolean().default(true),
  sort_order: z.coerce.number().int().min(0).max(500).default(0),
  awarded_by: z.string().trim().max(120).nullable().optional(),
});

export const staffPermissionsUpdateSchema = z.object({
  user_id: z.string().trim().min(5).max(80).regex(/^user_[A-Za-z0-9]+$/),
  is_active: z.boolean(),
  expires_at: z.string().nullable().optional(),
  permissions: z
    .partialRecord(z.enum(validAreaKeys), z.record(z.string(), z.boolean()))
    .default({}),
  allowed_tournament_ids: z.array(z.string().uuid()).nullable().optional(),
  allowed_game_ids: z.array(z.string().uuid()).nullable().optional(),
  notes: z.string().trim().max(300).optional().default(""),
});
