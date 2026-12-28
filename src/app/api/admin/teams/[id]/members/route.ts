import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { authorizeAdminApi, logAdminAudit } from "@/lib/auth";
import { formatDbError } from "@/lib/db-errors";
import { isSupabaseConfigured } from "@/lib/env";
import { revalidateForResource } from "@/lib/revalidate";
import {
  checkRateLimit,
  getClientIp,
  getUserAgent,
  rateLimitResponse,
  verifyCsrfOrigin,
} from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";
import { teamMemberSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

const removeMemberSchema = z.object({
  member_id: z.string().uuid().optional(),
  player_id: z.string().uuid().optional(),
});

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:tmem:get:${ip}`, limit: 90, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const authRes = await authorizeAdminApi({ area: "teams", action: "view" });
  if (!authRes.ok) return authRes.response;

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });

  if (!isSupabaseConfigured()) return NextResponse.json({ data: [] }, { status: 200 });
  const sb = getServiceSupabase();
  const { data, error } = await sb
    .from("team_members")
    .select("*, player:players(id, handle, display_name, avatar_url, in_game_name, in_game_id)")
    .eq("team_id", id)
    .order("joined_at", { ascending: true });

  if (error) {
    const fmt = formatDbError(error, "team_members");
    return NextResponse.json({ error: fmt.message }, { status: fmt.status });
  }
  return NextResponse.json({ data: data ?? [] }, { status: 200, headers: { "Cache-Control": "no-store" } });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:tmem:post:${ip}`, limit: 40, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const authRes = await authorizeAdminApi({ area: "teams", action: "edit" });
  if (!authRes.ok) return authRes.response;
  const { actor } = authRes;

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = teamMemberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const sb = getServiceSupabase();
  if (parsed.data.role === "captain") {
    // Demote any existing captain inside team_members and update teams.captain_player_id
    await sb
      .from("team_members")
      .update({ role: "member" })
      .eq("team_id", id)
      .eq("role", "captain");
    await sb
      .from("teams")
      .update({ captain_player_id: parsed.data.player_id })
      .eq("id", id);
  }

  const { data, error } = await sb
    .from("team_members")
    .upsert(
      {
        team_id: id,
        player_id: parsed.data.player_id,
        in_game_name: parsed.data.in_game_name,
        in_game_id: parsed.data.in_game_id,
        role: parsed.data.role,
      },
      { onConflict: "team_id,player_id" },
    )
    .select("*")
    .single();

  if (error) {
    const fmt = formatDbError(error, "team_members");
    return NextResponse.json({ error: fmt.message }, { status: fmt.status });
  }

  revalidateForResource("teams");
  await logAdminAudit({
    actor,
    action: parsed.data.role === "captain" ? "team_change_captain" : "team_add_member",
    entityType: "teams",
    entityId: id,
    afterState: data as Record<string, unknown>,
    ipAddress: ip,
    userAgent: getUserAgent(request),
    summary: `Added/updated roster member (${parsed.data.role}) in team`,
  });

  return NextResponse.json({ data }, { status: 201 });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:tmem:del:${ip}`, limit: 40, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const authRes = await authorizeAdminApi({ area: "teams", action: "edit" });
  if (!authRes.ok) return authRes.response;
  const { actor } = authRes;

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = removeMemberSchema.safeParse(body);
  if (!parsed.success || (!parsed.data.member_id && !parsed.data.player_id)) {
    return NextResponse.json({ error: "Provide member_id or player_id." }, { status: 400 });
  }

  const sb = getServiceSupabase();
  let query = sb.from("team_members").delete().eq("team_id", id);
  if (parsed.data.member_id) query = query.eq("id", parsed.data.member_id);
  else if (parsed.data.player_id) query = query.eq("player_id", parsed.data.player_id);

  const { error } = await query;
  if (error) {
    const fmt = formatDbError(error, "team_members");
    return NextResponse.json({ error: fmt.message }, { status: fmt.status });
  }

  revalidateForResource("teams");
  await logAdminAudit({
    actor,
    action: "team_remove_member",
    entityType: "teams",
    entityId: id,
    beforeState: parsed.data as Record<string, unknown>,
    ipAddress: ip,
    userAgent: getUserAgent(request),
    summary: "Removed member from team roster",
  });

  return NextResponse.json({ ok: true }, { status: 200 });
}
