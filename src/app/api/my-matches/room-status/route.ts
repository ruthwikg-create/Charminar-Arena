import { NextResponse, type NextRequest } from "next/server";
import { getSessionActor } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { isRoomReleasedNow } from "@/lib/room-access";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

/**
 * Lightweight live-update revision endpoint for My Matches.
 * Returns ZERO room IDs or passwords — strictly non-secret release flags & revision numbers
 * for tournaments where the signed-in, non-suspended caller has an APPROVED registration.
 */
export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:room-status:${ip}`, limit: 60, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const actor = await getSessionActor();
  if (!actor) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (actor.suspended) {
    return NextResponse.json(
      {
        suspended: true,
        reason: actor.suspensionReason,
        until: actor.suspendedUntil,
        tournaments: [],
        matches: [],
      },
      { status: 200, headers: { "Cache-Control": "no-store, private", Vary: "Cookie" } },
    );
  }
  if (!isSupabaseConfigured() || !actor.playerId) {
    return NextResponse.json(
      { suspended: false, tournaments: [], matches: [] },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  const sb = getServiceSupabase();
  const [{ data: capRegs }, { data: rosterRows }] = await Promise.all([
    sb
      .from("registrations")
      .select("tournament_id, team_id, status")
      .eq("captain_player_id", actor.playerId)
      .eq("status", "approved"),
    sb
      .from("registration_players")
      .select("tournament_id, registration:registrations!inner(status, team_id)")
      .eq("player_id", actor.playerId)
      .eq("is_active", true),
  ]);

  const approvedTournamentIds = new Set<string>();
  const myTeamIds = new Set<string>();

  for (const r of capRegs ?? []) {
    approvedTournamentIds.add(String(r.tournament_id));
    if (r.team_id) myTeamIds.add(String(r.team_id));
  }
  for (const row of rosterRows ?? []) {
    const reg = (row as unknown as { registration?: { status?: string; team_id?: string | null } }).registration;
    if (reg?.status === "approved") {
      approvedTournamentIds.add(String(row.tournament_id));
      if (reg.team_id) myTeamIds.add(String(reg.team_id));
    }
  }

  const tIds = [...approvedTournamentIds];
  if (tIds.length === 0) {
    return NextResponse.json(
      { suspended: false, tournaments: [], matches: [] },
      { status: 200, headers: { "Cache-Control": "no-store, private", Vary: "Cookie" } },
    );
  }

  const { data: initialTRows, error: tErr } = await sb
    .from("tournaments")
    .select("id, title, room_released, room_release_at, room_revision, room_released_at")
    .in("id", tIds);
  const tRows =
    tErr && (tErr.code === "PGRST204" || tErr.code === "42703") ? [] : (initialTRows ?? []);

  const { data: initialMRows, error: mErr } = await sb
    .from("matches")
    .select("id, tournament_id, title, starts_at, status, team_a_id, team_b_id, room_released, room_release_at, room_revision, room_released_at")
    .in("tournament_id", tIds);
  let mRows = initialMRows;
  if (mErr && (mErr.code === "PGRST204" || mErr.code === "42703")) {
    const legacy = await sb
      .from("matches")
      .select("id, tournament_id, title, starts_at, status, team_a_id, team_b_id, room_released, room_released_at")
      .in("tournament_id", tIds);
    mRows = (legacy.data ?? []) as typeof mRows;
  }

  const tournaments = (tRows ?? []).map((t) => ({
    tournament_id: String(t.id),
    title: String(t.title ?? ""),
    released: isRoomReleasedNow({
      roomReleased: Boolean(t.room_released),
      releaseAt: (t as { room_release_at?: string | null }).room_release_at ?? null,
    }),
    revision: Number((t as { room_revision?: number }).room_revision ?? 0),
    released_at: t.room_released_at ?? null,
  }));

  const matches = (mRows ?? [])
    .filter((m) => {
      if (!m.team_a_id && !m.team_b_id) return true;
      return (
        (m.team_a_id && myTeamIds.has(String(m.team_a_id))) ||
        (m.team_b_id && myTeamIds.has(String(m.team_b_id)))
      );
    })
    .map((m) => ({
      match_id: String(m.id),
      tournament_id: String(m.tournament_id),
      title: String(m.title ?? ""),
      released: isRoomReleasedNow({
        roomReleased: Boolean(m.room_released),
        releaseAt: (m as { room_release_at?: string | null }).room_release_at ?? null,
      }),
      revision: Number((m as { room_revision?: number }).room_revision ?? 0),
      released_at: m.room_released_at ?? null,
    }));

  return NextResponse.json(
    { suspended: false, tournaments, matches },
    { status: 200, headers: { "Cache-Control": "no-store, private", Vary: "Cookie" } },
  );
}
