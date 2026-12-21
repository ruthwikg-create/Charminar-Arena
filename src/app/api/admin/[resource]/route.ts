import { NextResponse, type NextRequest } from "next/server";
import { logAdminAudit, requireAdminActor } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
  verifyCsrfOrigin,
} from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";
import {
  gallerySchema,
  gameSchema,
  matchSchema,
  newsSchema,
  pageContentSchema,
  pointsRuleSchema,
  scoreSchema,
  teamSchema,
  tournamentSchema,
} from "@/lib/validation";
import type { ZodTypeAny } from "zod";

export const dynamic = "force-dynamic";

const READABLE_TABLES = new Set([
  "games",
  "tournaments",
  "matches",
  "scores",
  "points_rules",
  "teams",
  "players",
  "registrations",
  "news",
  "gallery",
  "page_content",
  "contact_messages",
  "audit_logs",
  "deletion_requests",
]);

const CREATE_SCHEMAS: Record<string, ZodTypeAny> = {
  games: gameSchema,
  tournaments: tournamentSchema,
  matches: matchSchema,
  scores: scoreSchema,
  points_rules: pointsRuleSchema,
  teams: teamSchema,
  news: newsSchema,
  gallery: gallerySchema,
  page_content: pageContentSchema,
};

function notFound() {
  return NextResponse.json({ error: "Not found." }, { status: 404 });
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ resource: string }> },
) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:get:${ip}`, limit: 120, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const actor = await requireAdminActor();
  if (!actor) return notFound();

  const { resource } = await context.params;
  if (!READABLE_TABLES.has(resource)) return notFound();
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ data: [], configured: false }, { status: 200 });
  }

  const sb = getServiceSupabase();
  let orderColumn = "created_at";
  if (resource === "games") orderColumn = "sort_order";
  if (resource === "gallery") orderColumn = "sort_order";
  if (resource === "page_content") orderColumn = "updated_at";
  if (resource === "points_rules") orderColumn = "name";
  if (resource === "deletion_requests") orderColumn = "requested_at";

  const { data, error } = await sb
    .from(resource)
    .select("*")
    .order(orderColumn, { ascending: resource === "games" || resource === "gallery" || resource === "points_rules" })
    .limit(200);

  if (error) {
    return NextResponse.json({ error: "Database query failed." }, { status: 500 });
  }
  return NextResponse.json(
    { data: data ?? [] },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ resource: string }> },
) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:post:${ip}`, limit: 60, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const actor = await requireAdminActor();
  if (!actor) return notFound();

  const { resource } = await context.params;
  const schema = CREATE_SCHEMAS[resource];
  if (!schema) return notFound();
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const payload = parsed.data as Record<string, unknown>;
  if (resource === "scores") {
    payload.entered_by_player_id = actor.playerId;
  }
  if (resource === "news" && payload.published === true && !payload.published_at) {
    payload.published_at = new Date().toISOString();
  }
  if (resource === "page_content") {
    payload.updated_by_player_id = actor.playerId;
  }

  const sb = getServiceSupabase();
  const query =
    resource === "page_content"
      ? sb.from(resource).upsert(payload, { onConflict: "page_key" }).select("*").single()
      : sb.from(resource).insert(payload).select("*").single();

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: error.code === "23505" ? "Duplicate record already exists." : "Create failed." },
      { status: error.code === "23505" ? 409 : 400 },
    );
  }

  await logAdminAudit({
    actor,
    action: "create",
    entityType: resource,
    entityId: (data as { id?: string } | null)?.id ?? null,
    afterState: data as Record<string, unknown>,
  });

  return NextResponse.json({ data }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
