import { NextResponse, type NextRequest } from "next/server";
import { authorizeAdminApi, logAdminAudit } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import {
  extractPlayerCard,
  mergePlayerCard,
  playerCardConfigSchema,
  resolvePlayerCard,
} from "@/lib/player-card";
import { extractPlayerMeta } from "@/lib/player-meta";
import { revalidateForResource } from "@/lib/revalidate";
import {
  checkRateLimit,
  getClientIp,
  getUserAgent,
  rateLimitResponse,
  verifyCsrfOrigin,
} from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";
import type { Team } from "@/lib/types";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f-]{36}$/i;

async function loadPlayerCardBundle(playerId: string) {
  const sb = getServiceSupabase();
  const [{ data: row, error }, { data: memberships }] = await Promise.all([
    sb
      .from("players")
      .select(
        "id, handle, display_name, avatar_url, in_game_name, in_game_id, in_game_ids, kills, deaths, matches_played, instagram_url, x_url, discord_handle, deleted_at",
      )
      .eq("id", playerId)
      .is("deleted_at", null)
      .maybeSingle(),
    sb
      .from("team_members")
      .select("role, team:teams(id, name, tag, logo_url, deleted_at)")
      .eq("player_id", playerId),
  ]);

  if (error || !row) return null;
  const r = row as Record<string, unknown>;
  type TeamRef = Pick<Team, "id" | "name" | "tag" | "logo_url"> & { deleted_at?: string | null };
  const validMems = ((memberships ?? []) as unknown as Array<{
    role: string;
    team: TeamRef | TeamRef[] | null;
  }>)
    .map((m) => ({
      role: m.role,
      team: Array.isArray(m.team) ? (m.team[0] ?? null) : m.team,
    }))
    .filter((m): m is { role: string; team: TeamRef } => Boolean(m.team && !m.team.deleted_at));
  const chosen = validMems.find((m) => m.role === "captain") ?? validMems[0] ?? null;
  const team = chosen?.team
    ? {
        id: chosen.team.id,
        name: chosen.team.name,
        tag: chosen.team.tag,
        logo_url: chosen.team.logo_url,
      }
    : null;
  const meta = extractPlayerMeta(r.in_game_ids);
  const config = extractPlayerCard(r.in_game_ids);
  const player = {
    id: String(r.id),
    handle: String(r.handle ?? ""),
    display_name: String(r.display_name ?? ""),
    avatar_url: (r.avatar_url as string | null) ?? null,
    in_game_name: (r.in_game_name as string | null) ?? null,
    in_game_id: (r.in_game_id as string | null) ?? null,
    play_role: meta.play_role,
    kills: Number(r.kills ?? 0),
    deaths: Number(r.deaths ?? 0),
    wins: meta.wins,
    instagram_url: (r.instagram_url as string | null) ?? null,
    x_url: (r.x_url as string | null) ?? null,
    discord_handle: (r.discord_handle as string | null) ?? null,
  };

  return {
    rawInGameIds: r.in_game_ids,
    player,
    team,
    teamRole: chosen?.role ?? null,
    config,
    resolved: resolvePlayerCard({
      player,
      team,
      teamRole: chosen?.role ?? null,
      config,
    }),
  };
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:pcard:get:${ip}`, limit: 90, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const authRes = await authorizeAdminApi({ area: "players", action: "view" });
  if (!authRes.ok) return authRes.response;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  const bundle = await loadPlayerCardBundle(id);
  if (!bundle) return NextResponse.json({ error: "Player not found." }, { status: 404 });

  return NextResponse.json(
    {
      data: {
        player: bundle.player,
        team: bundle.team,
        teamRole: bundle.teamRole,
        config: bundle.config,
        resolved: bundle.resolved,
      },
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:pcard:patch:${ip}`, limit: 60, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const authRes = await authorizeAdminApi({ area: "players", action: "edit" });
  if (!authRes.ok) return authRes.response;
  const { actor } = authRes;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const rawConfig =
    body && typeof body === "object" && !Array.isArray(body) && "config" in body
      ? (body as { config: unknown }).config
      : body;

  const parsed = playerCardConfigSchema.safeParse(rawConfig);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid player card configuration.", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const bundle = await loadPlayerCardBundle(id);
  if (!bundle) return NextResponse.json({ error: "Player not found." }, { status: 404 });

  const nextInGameIds = mergePlayerCard(bundle.rawInGameIds, parsed.data);
  const sb = getServiceSupabase();
  const { error } = await sb
    .from("players")
    .update({ in_game_ids: nextInGameIds })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: "Could not save player card." }, { status: 500 });
  }

  revalidateForResource("players", bundle.player.handle);
  await logAdminAudit({
    actor,
    action: "update_player_card",
    entityType: "players",
    entityId: id,
    beforeState: bundle.config ? { player_card: bundle.config } : null,
    afterState: { player_card: parsed.data },
    ipAddress: ip,
    userAgent: getUserAgent(request),
    summary: `Updated official player card for @${bundle.player.handle}`,
  });

  const resolved = resolvePlayerCard({
    player: bundle.player,
    team: bundle.team,
    teamRole: bundle.teamRole,
    config: parsed.data,
  });

  return NextResponse.json(
    {
      data: {
        player: bundle.player,
        team: bundle.team,
        teamRole: bundle.teamRole,
        config: parsed.data,
        resolved,
      },
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:pcard:del:${ip}`, limit: 30, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const authRes = await authorizeAdminApi({ area: "players", action: "edit" });
  if (!authRes.ok) return authRes.response;
  const { actor } = authRes;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  const bundle = await loadPlayerCardBundle(id);
  if (!bundle) return NextResponse.json({ error: "Player not found." }, { status: 404 });

  const nextInGameIds = mergePlayerCard(bundle.rawInGameIds, null);
  const sb = getServiceSupabase();
  const { error } = await sb
    .from("players")
    .update({ in_game_ids: nextInGameIds })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: "Could not reset player card." }, { status: 500 });
  }

  revalidateForResource("players", bundle.player.handle);
  await logAdminAudit({
    actor,
    action: "reset_player_card",
    entityType: "players",
    entityId: id,
    beforeState: bundle.config ? { player_card: bundle.config } : null,
    afterState: { player_card: null },
    ipAddress: ip,
    userAgent: getUserAgent(request),
    summary: `Reset official player card to defaults for @${bundle.player.handle}`,
  });

  const resolved = resolvePlayerCard({
    player: bundle.player,
    team: bundle.team,
    teamRole: bundle.teamRole,
    config: null,
  });

  return NextResponse.json(
    {
      data: {
        player: bundle.player,
        team: bundle.team,
        teamRole: bundle.teamRole,
        config: null,
        resolved,
      },
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
