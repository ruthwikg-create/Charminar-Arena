import { NextResponse, type NextRequest } from "next/server";
import { logAdminAudit, requireAdminActor } from "@/lib/auth";
import { sendScheduleChangeEmail } from "@/lib/email";
import { isSupabaseConfigured } from "@/lib/env";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
  verifyCsrfOrigin,
} from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";
import { formatIST } from "@/lib/utils";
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
import { z, type ZodTypeAny } from "zod";

export const dynamic = "force-dynamic";

const UPDATE_SCHEMAS: Record<string, ZodTypeAny> = {
  games: gameSchema.partial(),
  tournaments: tournamentSchema.partial(),
  matches: matchSchema.partial(),
  scores: scoreSchema.partial(),
  points_rules: pointsRuleSchema.partial(),
  teams: teamSchema.partial(),
  news: newsSchema.partial(),
  gallery: gallerySchema.partial(),
  page_content: pageContentSchema.partial(),
  contact_messages: z.object({
    status: z.enum(["new", "read", "replied", "archived"]),
  }),
  deletion_requests: z.object({
    status: z.enum(["pending", "completed", "cancelled"]),
  }),
};

const DELETABLE = new Set([
  "games",
  "tournaments",
  "matches",
  "scores",
  "points_rules",
  "teams",
  "news",
  "gallery",
  "contact_messages",
]);

function notFound() {
  return NextResponse.json({ error: "Not found." }, { status: 404 });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ resource: string; id: string }> },
) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:patch:${ip}`, limit: 60, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const actor = await requireAdminActor();
  if (!actor) return notFound();

  const { resource, id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return notFound();
  const schema = UPDATE_SCHEMAS[resource];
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

  const sb = getServiceSupabase();
  const { data: before } = await sb.from(resource).select("*").eq("id", id).maybeSingle();
  if (!before) return notFound();

  const updates = parsed.data as Record<string, unknown>;
  if (resource === "deletion_requests" && updates.status === "completed") {
    updates.processed_at = new Date().toISOString();
    const playerId = (before as { player_id?: string }).player_id;
    if (playerId) {
      await sb
        .from("players")
        .update({
          display_name: "Deleted Player",
          email_private: null,
          phone_private: null,
          guardian_name: null,
          avatar_url: null,
          bio: "",
          deleted_at: new Date().toISOString(),
        })
        .eq("id", playerId);
    }
  }

  const { data: after, error } = await sb
    .from(resource)
    .update(updates)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: "Update failed." }, { status: 400 });
  }

  // If match start time changed, notify approved captains via Resend
  if (
    resource === "matches" &&
    updates.starts_at &&
    updates.starts_at !== (before as { starts_at?: string }).starts_at
  ) {
    const matchRow = after as { tournament_id: string; title: string; starts_at: string };
    void (async () => {
      const [{ data: tRow }, { data: regs }] = await Promise.all([
        sb.from("tournaments").select("title").eq("id", matchRow.tournament_id).maybeSingle(),
        sb
          .from("registrations")
          .select("captain:players(email_private)")
          .eq("tournament_id", matchRow.tournament_id)
          .eq("status", "approved"),
      ]);
      const emails = (regs ?? [])
        .map((r) => (r as unknown as { captain?: { email_private?: string | null } }).captain?.email_private)
        .filter((e): e is string => Boolean(e));
      if (tRow?.title && emails.length > 0) {
        await sendScheduleChangeEmail({
          to: emails,
          tournamentTitle: tRow.title as string,
          matchTitle: matchRow.title,
          newTimeIST: formatIST(matchRow.starts_at),
        });
      }
    })();
  }

  await logAdminAudit({
    actor,
    action: "update",
    entityType: resource,
    entityId: id,
    beforeState: before as Record<string, unknown>,
    afterState: after as Record<string, unknown>,
  });

  return NextResponse.json({ data: after }, { status: 200, headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ resource: string; id: string }> },
) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:delete:${ip}`, limit: 40, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const actor = await requireAdminActor();
  if (!actor) return notFound();

  const { resource, id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return notFound();
  if (!DELETABLE.has(resource)) return notFound();
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  const sb = getServiceSupabase();
  const { data: before } = await sb.from(resource).select("*").eq("id", id).maybeSingle();
  if (!before) return notFound();

  const { error } = await sb.from(resource).delete().eq("id", id);
  if (error) {
    return NextResponse.json(
      { error: "Cannot delete record (it may be referenced by tournaments or matches)." },
      { status: 409 },
    );
  }

  await logAdminAudit({
    actor,
    action: "delete",
    entityType: resource,
    entityId: id,
    beforeState: before as Record<string, unknown>,
  });

  return NextResponse.json({ ok: true, id }, { status: 200, headers: { "Cache-Control": "no-store" } });
}
