import { z } from "zod";

const uuidSchema = z.string().uuid();
const safeSlugSchema = z
  .string()
  .trim()
  .min(2)
  .max(90)
  .regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers, and hyphens only.");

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
  description: z.string().trim().max(500).default(""),
  minaret_index: z.coerce.number().int().min(0).max(3),
  accent_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  modes: z.array(z.enum(["solo", "duo", "squad"])).min(1),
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
  description: z.string().trim().max(3000).default(""),
  rules_md: z.string().trim().max(8000).default(""),
  eligibility_md: z.string().trim().max(4000).default(""),
  prize_pool_text: z.string().trim().max(80).default("TBA"),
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
  closed_reason: z.string().trim().max(240).optional().nullable(),
});

export const matchSchema = z.object({
  tournament_id: uuidSchema,
  title: z.string().trim().min(2).max(120),
  stage: z.string().trim().min(2).max(60).default("Finals"),
  round_number: z.coerce.number().int().min(1).max(20).default(1),
  match_number: z.coerce.number().int().min(1).max(128).default(1),
  map_name: z.string().trim().max(60).optional().nullable(),
  mode: z.enum(["solo", "duo", "squad"]).default("squad"),
  status: z.enum(["scheduled", "live", "completed", "cancelled"]).default("scheduled"),
  starts_at: z.string().min(4),
  team_a_id: z.string().uuid().optional().nullable(),
  team_b_id: z.string().uuid().optional().nullable(),
  team_a_score: z.coerce.number().min(0).max(1000).optional().nullable(),
  team_b_score: z.coerce.number().min(0).max(1000).optional().nullable(),
  winner_team_id: z.string().uuid().optional().nullable(),
  stream_url: safeImageUrl,
});

export const roomReleaseSchema = z.object({
  room_id: z.string().trim().min(2).max(64),
  room_password: z.string().trim().min(1).max(64),
  release: z.boolean().default(true),
});

export const scoreSchema = z.object({
  tournament_id: uuidSchema,
  match_id: uuidSchema,
  team_id: uuidSchema,
  placement: z.coerce.number().int().min(1).max(256),
  kills: z.coerce.number().int().min(0).max(200),
  bonus_points: z.coerce.number().min(-100).max(100).default(0),
  penalty_points: z.coerce.number().min(0).max(100).default(0),
  notes: z.string().trim().max(240).optional().default(""),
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
  status: z.enum(["pending", "approved", "rejected", "waitlisted", "withdrawn"]),
  review_note: z.string().trim().max(300).optional().default(""),
});

export const newsSchema = z.object({
  slug: safeSlugSchema,
  title: z.string().trim().min(3).max(160),
  excerpt: z.string().trim().max(400).default(""),
  body_md: z.string().trim().min(10).max(20000),
  cover_url: safeImageUrl,
  category: z.string().trim().min(2).max(40).default("Announcement"),
  published: z.boolean().default(false),
  author_name: z.string().trim().min(2).max(80).default("Charminar Arena Desk"),
});

export const gallerySchema = z.object({
  album_slug: safeSlugSchema,
  album_title: z.string().trim().min(2).max(100),
  tournament_id: z.string().uuid().optional().nullable(),
  title: z.string().trim().min(2).max(120),
  caption: z.string().trim().max(300).default(""),
  image_url: z.string().trim().min(1),
  alt_text: z.string().trim().min(3).max(200),
  sort_order: z.coerce.number().int().min(0).max(500).default(0),
});

export const pageContentSchema = z.object({
  page_key: safeSlugSchema,
  title: z.string().trim().min(2).max(160),
  subtitle: z.string().trim().max(240).default(""),
  body: z.record(z.string(), z.unknown()).default({}),
});

export const teamSchema = z.object({
  slug: safeSlugSchema,
  name: z.string().trim().min(2).max(80),
  tag: z.string().trim().min(2).max(8),
  primary_game_id: z.string().uuid().optional().nullable(),
  region: z.string().trim().min(2).max(60).default("Hyderabad"),
  bio: z.string().trim().max(500).default(""),
  logo_url: safeImageUrl,
});
