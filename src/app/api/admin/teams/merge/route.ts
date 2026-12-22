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
import { teamMergeSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * Merges a duplicate source team into a target team with ZERO data loss:
 *   - Copies non-conflicting members into target team
 *   - Re-links registrations, matches (team_a/team_b/winner), and scores
 *   - Soft-deletes source team and records merged_into_team_id
 */
export async function POST(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:tmerge:${ip}`, limit: 15, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const authRes = await authorizeAdminApi({ area: "teams", action: "delete" });
  if (!authRes.ok) return authRes.response;
  const { actor } = authRes;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = teamMergeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Select two valid team IDs." }, { status: 400 });
  }

  const { source_team_id: sourceId, target_team_id: targetId } = parsed.data;
  if (sourceId === targetId) {
    return NextResponse.json({ error: "Source and target teams must be different." }, { status: 400 });
  }

  const sb = getServiceSupabase();
  const [{ data: src }, { data: tgt }] = await Promise.all([
    sb.from("teams").select("id, name, tag").eq("id", sourceId).maybeSingle(),
    sb.from("teams").select("id, name, tag").eq("id", targetId).maybeSingle(),
  ]);
  if (!src || !tgt) {
    return NextResponse.json({ error: "One or both teams were not found." }, { status: 404 });
  }

  // Move non-duplicate members
  const { data: srcMembers } = await sb
    .from("team_members")
    .select("player_id, in_game_name, in_game_id, role")
    .eq("team_id", sourceId);

  let movedMembers = 0;
  for (const m of srcMembers ?? []) {
    const { error } = await sb.from("team_members").upsert(
      {
        team_id: targetId,
        player_id: m.player_id,
        in_game_name: m.in_game_name,
        in_game_id: m.in_game_id,
        role: m.role === "captain" ? "member" : m.role,
      },
      { onConflict: "team_id,player_id", ignoreDuplicates: true },
    );
    if (!error) movedMembers += 1;
  }

  // Re-link registrations & matches & scores
  await Promise.all([
    sb.from("registrations").update({ team_id: targetId }).eq("team_id", sourceId),
    sb.from("matches").update({ team_a_id: targetId }).eq("team_a_id", sourceId),
    sb.from("matches").update({ team_b_id: targetId }).eq("team_b_id", sourceId),
    sb.from("matches").update({ winner_team_id: targetId }).eq("winner_team_id", sourceId),
  ]);

  // Move scores safely (skip match_id collisions where target already has a score)
  const { data: srcScores } = await sb.from("scores").select("id, match_id").eq("team_id", sourceId);
  const { data: tgtScores } = await sb.from("scores").select("match_id").eq("team_id", targetId);
  const existingMatches = new Set((tgtScores ?? []).map((s) => String(s.match_id)));
  let movedScores = 0;
  for (const s of srcScores ?? []) {
    if (!existingMatches.has(String(s.match_id))) {
      await sb.from("scores").update({ team_id: targetId }).eq("id", s.id);
      movedScores += 1;
    }
  }

  // Soft-delete source team & record merge link
  const { error: mergeErr } = await sb
    .from("teams")
    .update({
      deleted_at: new Date().toISOString(),
      deleted_by: actor.clerkUserId,
      merged_into_team_id: targetId,
    })
    .eq("id", sourceId);

  if (mergeErr) {
    const fmt = formatDbError(mergeErr, "teams");
    return NextResponse.json({ error: fmt.message }, { status: fmt.status });
  }

  revalidateForResource("teams");
  revalidateForResource("leaderboards");

  await logAdminAudit({
    actor,
    action: "team_merge",
    entityType: "teams",
    entityId: targetId,
    beforeState: { source_team_id: sourceId, source_name: src.name },
    afterState: {
      target_team_id: targetId,
      target_name: tgt.name,
      moved_members: movedMembers,
      moved_scores: movedScores,
    },
    ipAddress: ip,
    userAgent: getUserAgent(request),
    summary: `Merged team '${String(src.name)}' into '${String(tgt.name)}'`,
    sensitive: true,
  });

  return NextResponse.json(
    { ok: true, target_team_id: targetId, moved_members: movedMembers, moved_scores: movedScores },
    { status: 200 },
  );
}
