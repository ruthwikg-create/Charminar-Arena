import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { authorizeAdminApi, logAdminAudit } from "@/lib/auth";
import { formatDbError } from "@/lib/db-errors";
import { isSupabaseConfigured } from "@/lib/env";
import { revalidateForResource } from "@/lib/revalidate";
import { buildSingleEliminationSkeleton } from "@/lib/scoring";
import {
  checkRateLimit,
  getClientIp,
  getUserAgent,
  rateLimitResponse,
  verifyCsrfOrigin,
} from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const generateBracketSchema = z.object({
  team_ids: z.array(z.string().uuid()).min(2).max(64),
  starts_at: z.string().min(4),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:bracket:${ip}`, limit: 15, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const authRes = await authorizeAdminApi({
    area: "matches",
    action: "add",
    tournamentId: id,
  });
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

  const parsed = generateBracketSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Provide between 2 and 64 valid team IDs." }, { status: 400 });
  }

  const sb = getServiceSupabase();
  const { data: tournament } = await sb
    .from("tournaments")
    .select("id, mode")
    .eq("id", id)
    .maybeSingle();

  if (!tournament) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const skeleton = buildSingleEliminationSkeleton(parsed.data.team_ids);
  const startBase = new Date(parsed.data.starts_at).getTime();

  const insertedIds = new Map<string, string>();
  const createdMatches = [];

  const ordered = [...skeleton].sort(
    (a, b) => b.round_number - a.round_number || a.match_number - b.match_number,
  );

  for (const slot of ordered) {
    const nextKey =
      slot.next_match_round && slot.next_match_number
        ? `${slot.next_match_round}:${slot.next_match_number}`
        : null;
    const nextMatchId = nextKey ? (insertedIds.get(nextKey) ?? null) : null;
    const matchStart = new Date(startBase + (slot.round_number - 1) * 90 * 60 * 1000).toISOString();

    const { data, error } = await sb
      .from("matches")
      .insert({
        tournament_id: id,
        title: `${slot.stage} — M${slot.match_number}`,
        stage: slot.stage,
        round_number: slot.round_number,
        match_number: slot.match_number,
        mode: tournament.mode,
        status: "scheduled",
        starts_at: matchStart,
        team_a_id: slot.team_a_id,
        team_b_id: slot.team_b_id,
        next_match_id: nextMatchId,
        next_match_slot: slot.next_match_slot,
      })
      .select("id, title, round_number, match_number")
      .single();

    if (error || !data) {
      const fmt = formatDbError(error, "matches");
      return NextResponse.json({ error: fmt.message }, { status: fmt.status });
    }
    insertedIds.set(`${slot.round_number}:${slot.match_number}`, data.id as string);
    createdMatches.push(data);
  }

  revalidateForResource("matches");
  await logAdminAudit({
    actor,
    action: "generate_bracket",
    entityType: "tournaments",
    entityId: id,
    afterState: { match_count: createdMatches.length },
    ipAddress: ip,
    userAgent: getUserAgent(request),
    summary: `Generated ${createdMatches.length}-match single-elimination bracket`,
  });

  return NextResponse.json({ data: createdMatches }, { status: 201 });
}
