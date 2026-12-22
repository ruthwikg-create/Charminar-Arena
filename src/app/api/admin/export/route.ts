import { NextResponse, type NextRequest } from "next/server";
import { authorizeAdminApi, logAdminAudit } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { checkRateLimit, getClientIp, getUserAgent, rateLimitResponse } from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";
import { sanitizeCsvCell } from "@/lib/utils";

export const dynamic = "force-dynamic";

function csvRow(cells: unknown[]): string {
  return cells
    .map((c) => {
      const safe = sanitizeCsvCell(c);
      return `"${safe.replaceAll('"', '""')}"`;
    })
    .join(",");
}

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:export:${ip}`, limit: 20, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const type = request.nextUrl.searchParams.get("type") ?? "results";
  const tournamentId = request.nextUrl.searchParams.get("tournament_id")?.trim() || null;

  const authRes = await authorizeAdminApi({
    area: "export",
    action: "export",
    tournamentId: tournamentId && /^[0-9a-f-]{36}$/i.test(tournamentId) ? tournamentId : null,
  });
  if (!authRes.ok) return authRes.response;
  const { actor } = authRes;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  const sb = getServiceSupabase();
  let lines: string[] = [];
  let filename = `charminar-arena-${type}.csv`;

  if (type === "players") {
    const { data, error } = await sb
      .from("players")
      .select("id, handle, display_name, email_private, phone_private, is_suspended, is_permanent_ban, suspended_until, created_at")
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(5000);
    if (error) return NextResponse.json({ error: "Export failed." }, { status: 500 });
    lines = [
      csvRow(["ID", "Handle", "Display Name", "Email", "Phone", "Suspended", "Permanent Ban", "Suspended Until", "Created At"]),
      ...(data ?? []).map((p) =>
        csvRow([p.id, p.handle, p.display_name, p.email_private ?? "", p.phone_private ?? "", p.is_suspended, p.is_permanent_ban, p.suspended_until ?? "", p.created_at]),
      ),
    ];
    filename = "charminar-arena-players.csv";
  } else if (type === "registrations") {
    let q = sb
      .from("registrations")
      .select("id, tournament_id, team_name, captain_ign, captain_in_game_id, status, checked_in_at, created_at, tournament:tournaments(title)")
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(5000);
    if (tournamentId && /^[0-9a-f-]{36}$/i.test(tournamentId)) {
      q = q.eq("tournament_id", tournamentId);
    }
    const { data, error } = await q;
    if (error) return NextResponse.json({ error: "Export failed." }, { status: 500 });
    lines = [
      csvRow(["ID", "Tournament", "Team Name", "Captain IGN", "Captain In-Game ID", "Status", "Checked In At", "Created At"]),
      ...(data ?? []).map((r) => {
        const t = (r as unknown as { tournament?: { title?: string } }).tournament;
        return csvRow([r.id, t?.title ?? r.tournament_id, r.team_name, r.captain_ign, r.captain_in_game_id, r.status, r.checked_in_at ?? "", r.created_at]);
      }),
    ];
    filename = "charminar-arena-registrations.csv";
  } else if (type === "results") {
    let q = sb
      .from("scores")
      .select("id, tournament_id, match_id, team_id, placement, kills, placement_points, kill_points, bonus_points, penalty_points, total_points, notes, team:teams(name, tag), match:matches(title, stage), tournament:tournaments(title)")
      .is("deleted_at", null)
      .order("total_points", { ascending: false })
      .limit(5000);
    if (tournamentId && /^[0-9a-f-]{36}$/i.test(tournamentId)) {
      q = q.eq("tournament_id", tournamentId);
    }
    const { data, error } = await q;
    if (error) return NextResponse.json({ error: "Export failed." }, { status: 500 });
    lines = [
      csvRow(["Tournament", "Match", "Stage", "Team", "Tag", "Placement", "Kills", "Placement Pts", "Kill Pts", "Bonus", "Penalty", "Total Pts", "Notes"]),
      ...(data ?? []).map((s) => {
        const row = s as unknown as {
          team?: { name?: string; tag?: string };
          match?: { title?: string; stage?: string };
          tournament?: { title?: string };
        };
        return csvRow([
          row.tournament?.title ?? s.tournament_id,
          row.match?.title ?? s.match_id,
          row.match?.stage ?? "",
          row.team?.name ?? s.team_id,
          row.team?.tag ?? "",
          s.placement,
          s.kills,
          s.placement_points,
          s.kill_points,
          s.bonus_points,
          s.penalty_points,
          s.total_points,
          s.notes ?? "",
        ]);
      }),
    ];
    filename = "charminar-arena-results.csv";
  } else {
    return NextResponse.json({ error: "Invalid export type." }, { status: 400 });
  }

  await logAdminAudit({
    actor,
    action: "export_csv",
    entityType: type,
    entityId: tournamentId,
    afterState: { rows: Math.max(0, lines.length - 1) },
    ipAddress: ip,
    userAgent: getUserAgent(request),
    summary: `Exported ${type} CSV (${Math.max(0, lines.length - 1)} rows)`,
  });

  return new NextResponse(lines.join("\r\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
