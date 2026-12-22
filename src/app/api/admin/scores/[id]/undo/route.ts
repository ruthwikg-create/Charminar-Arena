import { NextResponse, type NextRequest } from "next/server";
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

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:sundo:${ip}`, limit: 30, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const authRes = await authorizeAdminApi({ area: "scores", action: "edit" });
  if (!authRes.ok) return authRes.response;
  const { actor } = authRes;

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  const sb = getServiceSupabase();
  const { data: scoreRow } = await sb
    .from("scores")
    .select("id, is_locked, match_id")
    .eq("id", id)
    .maybeSingle();

  if (!scoreRow) return NextResponse.json({ error: "Score not found." }, { status: 404 });
  if (scoreRow.is_locked) {
    return NextResponse.json({ error: "Unlock this score before undoing changes." }, { status: 409 });
  }

  const { data: rev, error: revErr } = await sb
    .from("score_revisions")
    .select("*")
    .eq("score_id", id)
    .eq("undone", false)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (revErr) {
    const fmt = formatDbError(revErr, "score_revisions");
    return NextResponse.json({ error: fmt.message }, { status: fmt.status });
  }
  if (!rev || !rev.before_state) {
    return NextResponse.json({ error: "No previous revision available to undo." }, { status: 404 });
  }

  const prev = rev.before_state as Record<string, unknown>;
  const { data: restored, error: updErr } = await sb
    .from("scores")
    .update({
      placement: Number(prev.placement ?? 1),
      kills: Number(prev.kills ?? 0),
      bonus_points: Number(prev.bonus_points ?? 0),
      penalty_points: Number(prev.penalty_points ?? 0),
      notes: prev.notes ?? null,
      adjustment_reason: `Undo revision ${String(rev.id).slice(0, 8)}`,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (updErr) {
    const fmt = formatDbError(updErr, "scores");
    return NextResponse.json({ error: fmt.message }, { status: fmt.status });
  }

  await sb.from("score_revisions").update({ undone: true }).eq("id", rev.id);
  revalidateForResource("scores");

  await logAdminAudit({
    actor,
    action: "score_undo",
    entityType: "scores",
    entityId: id,
    beforeState: rev.after_state as Record<string, unknown>,
    afterState: restored as Record<string, unknown>,
    ipAddress: ip,
    userAgent: getUserAgent(request),
    summary: `Undid last change to score ${id.slice(0, 8)}`,
  });

  return NextResponse.json({ ok: true, data: restored }, { status: 200 });
}
