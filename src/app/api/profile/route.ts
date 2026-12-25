import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSessionActor, isStaffRole } from "@/lib/auth";
import { CARD_THEME_VALUES } from "@/lib/card-themes";
import { SIGNATURE_FONT_VALUES } from "@/lib/signature-fonts";
import { getSpecialTitle } from "@/lib/titles";
import { isSupabaseConfigured } from "@/lib/env";
import {
  PLAYER_ROLE_SET,
  extractPlayerMeta,
  mergePlayerMeta,
} from "@/lib/player-meta";
import { revalidateForResource } from "@/lib/revalidate";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
  verifyCsrfOrigin,
} from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const safeOptionalUrl = z
  .string()
  .trim()
  .max(240)
  .refine(
    (v) => v === "" || v.startsWith("https://") || v.startsWith("http://"),
    "Must be a valid http(s) link.",
  )
  .nullable()
  .optional();

const safeSignatureUrl = z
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
  .optional();

const FORBIDDEN_SELF_FIELDS = [
  "role",
  "kills",
  "deaths",
  "matches_played",
  "wins",
  "tags",
  "in_game_ids",
  "is_suspended",
  "is_permanent_ban",
  "suspended_until",
  "suspension_reason",
  "suspended_by",
  "suspended_at",
  "badges",
  "trophies",
  "clerk_user_id",
  "deleted_at",
] as const;

const profileUpdateSchema = z.object({
  display_name: z.string().trim().min(2).max(60),
  handle: z
    .string()
    .trim()
    .min(3)
    .max(32)
    .regex(/^[a-z0-9_-]+$/, "Use lowercase letters, numbers, hyphens, or underscores."),
  bio: z.string().trim().max(320).default(""),
  primary_game_id: z.string().uuid().nullable().optional(),
  in_game_name: z.string().trim().max(40).nullable().optional(),
  in_game_id: z.string().trim().max(40).nullable().optional(),
  play_role: z
    .string()
    .trim()
    .max(40)
    .refine(
      (v) => v === "" || PLAYER_ROLE_SET.has(v),
      "Select a valid in-game role from the list.",
    )
    .nullable()
    .optional(),
  instagram_url: safeOptionalUrl,
  youtube_url: safeOptionalUrl,
  x_url: safeOptionalUrl,
  discord_handle: z.string().trim().max(60).nullable().optional(),
  twitch_url: safeOptionalUrl,
  signature: z.string().trim().max(120).default(""),
  signature_url: safeSignatureUrl,
  card_theme: z.enum(CARD_THEME_VALUES).default("default"),
  signature_font: z.enum(SIGNATURE_FONT_VALUES).default("classic"),
  title: z.string().trim().max(60).nullable().optional(),
});

const PROFILE_SELECT =
  "id, handle, display_name, bio, avatar_url, signature, signature_url, card_theme, signature_font, title, primary_game_id, in_game_name, in_game_id, in_game_ids, instagram_url, youtube_url, x_url, discord_handle, twitch_url";

function formatProfileResponse(row: Record<string, unknown>) {
  const meta = extractPlayerMeta(row.in_game_ids);
  return {
    id: row.id,
    handle: row.handle,
    display_name: row.display_name,
    bio: row.bio,
    avatar_url: row.avatar_url,
    signature: row.signature,
    signature_url: row.signature_url,
    card_theme: row.card_theme,
    signature_font: row.signature_font,
    title: row.title,
    primary_game_id: row.primary_game_id,
    in_game_name: row.in_game_name,
    in_game_id: row.in_game_id,
    instagram_url: row.instagram_url,
    youtube_url: row.youtube_url,
    x_url: row.x_url,
    discord_handle: row.discord_handle,
    twitch_url: row.twitch_url,
    play_role: meta.play_role,
  };
}

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:profile:get:${ip}`, limit: 60, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const actor = await getSessionActor();
  if (!actor || !actor.playerId) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  const sb = getServiceSupabase();
  const { data, error } = await sb
    .from("players")
    .select(PROFILE_SELECT)
    .eq("id", actor.playerId)
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json({ error: "Profile not found." }, { status: 404 });
  }
  return NextResponse.json(
    { data: formatProfileResponse(data as Record<string, unknown>) },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:profile:patch:${ip}`, limit: 20, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const actor = await getSessionActor();
  if (!actor || !actor.playerId) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
  const rawObj = raw as Record<string, unknown>;

  // Strictly block any player attempt to self-modify admin-only stats, tags, wins, roles, or bans.
  const attemptedForbidden = FORBIDDEN_SELF_FIELDS.filter((k) => k in rawObj);
  if (attemptedForbidden.length > 0) {
    return NextResponse.json(
      {
        error: `Only Charminar Arena Admins can edit: ${attemptedForbidden.join(", ")}.`,
      },
      { status: 403 },
    );
  }

  const parsed = profileUpdateSchema.safeParse(rawObj);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please check your profile details.", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const staff = isStaffRole(actor.role);
  const sb = getServiceSupabase();

  const { data: currentRow } = await sb
    .from("players")
    .select("handle, in_game_ids")
    .eq("id", actor.playerId)
    .maybeSingle();

  if (!currentRow) {
    return NextResponse.json({ error: "Profile not found." }, { status: 404 });
  }

  // Strictly validate selected primary game exists when provided.
  if (parsed.data.primary_game_id) {
    const { data: gameRow } = await sb
      .from("games")
      .select("id")
      .eq("id", parsed.data.primary_game_id)
      .is("deleted_at", null)
      .maybeSingle();
    if (!gameRow) {
      return NextResponse.json(
        { error: "Selected game was not found." },
        { status: 400 },
      );
    }
  }

  // Strictly whitelist editable non-privileged columns (never role/stats/tags/wins!).
  const patch: Record<string, unknown> = {
    display_name: parsed.data.display_name,
    handle: parsed.data.handle,
    bio: parsed.data.bio,
    signature: parsed.data.signature.trim() || null,
    card_theme: parsed.data.card_theme,
    signature_font: parsed.data.signature_font,
  };

  if (parsed.data.primary_game_id !== undefined) {
    patch.primary_game_id = parsed.data.primary_game_id || null;
  }
  if (parsed.data.in_game_name !== undefined) {
    patch.in_game_name = parsed.data.in_game_name?.trim() || null;
  }
  if (parsed.data.in_game_id !== undefined) {
    patch.in_game_id = parsed.data.in_game_id?.trim() || null;
  }
  if (parsed.data.instagram_url !== undefined) {
    patch.instagram_url = parsed.data.instagram_url?.trim() || null;
  }
  if (parsed.data.youtube_url !== undefined) {
    patch.youtube_url = parsed.data.youtube_url?.trim() || null;
  }
  if (parsed.data.x_url !== undefined) {
    patch.x_url = parsed.data.x_url?.trim() || null;
  }
  if (parsed.data.discord_handle !== undefined) {
    patch.discord_handle = parsed.data.discord_handle?.trim() || null;
  }
  if (parsed.data.twitch_url !== undefined) {
    patch.twitch_url = parsed.data.twitch_url?.trim() || null;
  }
  if (parsed.data.signature_url !== undefined) {
    patch.signature_url = parsed.data.signature_url?.trim() || null;
  }
  if (parsed.data.play_role !== undefined) {
    // Merge ONLY `play_role` into `in_game_ids` so admin `tags`, `wins`, and game IDs stay untouched!
    patch.in_game_ids = mergePlayerMeta(currentRow.in_game_ids, {
      play_role: parsed.data.play_role || null,
    });
  }

  if (parsed.data.title !== undefined) {
    if (!staff) {
      return NextResponse.json(
        { error: "Only Charminar Arena Admins can edit player titles." },
        { status: 403 },
      );
    }
    let nextTitle: string | null = null;
    if (parsed.data.title) {
      const def = getSpecialTitle(parsed.data.title);
      nextTitle = def ? def.value : parsed.data.title.trim().slice(0, 60);
    }
    patch.title = nextTitle;
  }

  const { data, error } = await sb
    .from("players")
    .update(patch)
    .eq("id", actor.playerId)
    .select(PROFILE_SELECT)
    .single();

  if (error) {
    return NextResponse.json(
      { error: error.code === "23505" ? "That handle is already taken." : "Update failed." },
      { status: error.code === "23505" ? 409 : 400 },
    );
  }

  const oldHandle = typeof currentRow.handle === "string" ? currentRow.handle : null;
  const newHandle = typeof data.handle === "string" ? data.handle : null;
  if (oldHandle && oldHandle !== newHandle) {
    revalidateForResource("players", oldHandle);
  }
  revalidateForResource("players", newHandle);

  return NextResponse.json(
    { data: formatProfileResponse(data as Record<string, unknown>) },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
