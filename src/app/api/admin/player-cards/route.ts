import { NextResponse, type NextRequest } from "next/server";
import { authorizeAdminApi } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { extractPlayerMeta } from "@/lib/player-meta";
import { extractPlayerCard, resolvePlayerCard } from "@/lib/player-card";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";
import type { Team } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:pcards:get:${ip}`, limit: 90, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const authRes = await authorizeAdminApi({ area: "players", action: "view" });
  if (!authRes.ok) return authRes.response;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ data: [], teams: [] }, { status: 200 });
  }

  const sb = getServiceSupabase();
  const [playersRes, membershipsRes, teamsRes] = await Promise.all([
    sb
      .from("players")
      .select(
        "id, handle, display_name, avatar_url, in_game_name, in_game_id, in_game_ids, kills, deaths, matches_played, instagram_url, x_url, discord_handle, deleted_at",
      )
      .is("deleted_at", null)
      .order("display_name", { ascending: true })
      .limit(300),
    sb
      .from("team_members")
      .select("player_id, team_id, role, joined_at")
      .order("joined_at", { ascending: true }),
    sb.from("teams").select("id, slug, name, tag, logo_url, deleted_at").is("deleted_at", null),
  ]);

  if (playersRes.error) {
    return NextResponse.json({ error: "Failed to load players for card studio." }, { status: 500 });
  }

  const teamsMap = new Map<string, Pick<Team, "id" | "name" | "tag" | "logo_url">>();
  for (const t of (teamsRes.data ?? []) as Array<Pick<Team, "id" | "name" | "tag" | "logo_url">>) {
    teamsMap.set(t.id, t);
  }

  // Pick the player's captain team first, otherwise earliest membership.
  const membershipByPlayer = new Map<string, { team_id: string; role: string }>();
  for (const m of (membershipsRes.data ?? []) as Array<{
    player_id: string;
    team_id: string;
    role: string;
  }>) {
    if (!teamsMap.has(m.team_id)) continue;
    const prev = membershipByPlayer.get(m.player_id);
    if (!prev || (m.role === "captain" && prev.role !== "captain")) {
      membershipByPlayer.set(m.player_id, { team_id: m.team_id, role: m.role });
    }
  }

  const items = ((playersRes.data ?? []) as Array<Record<string, unknown>>).map((row) => {
    const meta = extractPlayerMeta(row.in_game_ids);
    const storedConfig = extractPlayerCard(row.in_game_ids);
    const mem = membershipByPlayer.get(String(row.id));
    const team = mem ? (teamsMap.get(mem.team_id) ?? null) : null;
    const playerInfo = {
      id: String(row.id),
      handle: String(row.handle ?? ""),
      display_name: String(row.display_name ?? ""),
      avatar_url: (row.avatar_url as string | null) ?? null,
      in_game_name: (row.in_game_name as string | null) ?? null,
      in_game_id: (row.in_game_id as string | null) ?? null,
      play_role: meta.play_role,
      kills: Number(row.kills ?? 0),
      deaths: Number(row.deaths ?? 0),
      wins: meta.wins,
      instagram_url: (row.instagram_url as string | null) ?? null,
      x_url: (row.x_url as string | null) ?? null,
      discord_handle: (row.discord_handle as string | null) ?? null,
    };

    return {
      player: playerInfo,
      team,
      teamRole: mem?.role ?? null,
      config: storedConfig,
      resolved: resolvePlayerCard({
        player: playerInfo,
        team,
        teamRole: mem?.role ?? null,
        config: storedConfig,
      }),
    };
  });

  return NextResponse.json(
    { data: items, teams: [...teamsMap.values()] },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
