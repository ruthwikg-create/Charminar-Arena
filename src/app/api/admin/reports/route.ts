import { NextResponse, type NextRequest } from "next/server";
import { authorizeAdminApi } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:reports:${ip}`, limit: 60, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const authRes = await authorizeAdminApi({ area: "reports", action: "view" });
  if (!authRes.ok) return authRes.response;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ configured: false, data: null }, { status: 200 });
  }

  const sb = getServiceSupabase();

  const [
    tournamentsRes,
    playersRes,
    teamsRes,
    regsRes,
    matchesRes,
    emailsRes,
    auditRes,
  ] = await Promise.all([
    sb.from("tournaments").select("id, status").limit(1000),
    sb.from("players").select("id, is_suspended, is_permanent_ban, deleted_at").limit(5000),
    sb.from("teams").select("id, is_suspended, deleted_at").limit(2000),
    sb.from("registrations").select("id, status").limit(5000),
    sb.from("matches").select("id, status, room_released").limit(2000),
    sb.from("email_jobs").select("id, status").limit(5000),
    sb.from("audit_logs").select("id, is_sensitive").limit(5000),
  ]);

  const byStatus = (rows: Array<{ status?: unknown }> | null | undefined) => {
    const counts: Record<string, number> = {};
    for (const r of rows ?? []) {
      const k = String(r.status ?? "unknown");
      counts[k] = (counts[k] ?? 0) + 1;
    }
    return counts;
  };

  const activePlayers = (playersRes.data ?? []).filter((p) => !p.deleted_at);
  const suspendedPlayers = activePlayers.filter((p) => p.is_suspended || p.is_permanent_ban);

  return NextResponse.json(
    {
      configured: true,
      data: {
        tournaments: {
          total: (tournamentsRes.data ?? []).length,
          byStatus: byStatus(tournamentsRes.data),
        },
        players: {
          total: activePlayers.length,
          suspended: suspendedPlayers.length,
          banned: activePlayers.filter((p) => p.is_permanent_ban).length,
        },
        teams: {
          total: (teamsRes.data ?? []).filter((t) => !t.deleted_at).length,
          suspended: (teamsRes.data ?? []).filter((t) => !t.deleted_at && t.is_suspended).length,
        },
        registrations: {
          total: (regsRes.data ?? []).length,
          byStatus: byStatus(regsRes.data),
        },
        matches: {
          total: (matchesRes.data ?? []).length,
          roomsReleased: (matchesRes.data ?? []).filter((m) => m.room_released).length,
          byStatus: byStatus(matchesRes.data),
        },
        emails: {
          total: emailsRes.error ? 0 : (emailsRes.data ?? []).length,
          byStatus: emailsRes.error ? {} : byStatus(emailsRes.data),
          needsMigration: Boolean(emailsRes.error),
        },
        audit: {
          total: (auditRes.data ?? []).length,
          sensitive: (auditRes.data ?? []).filter((a) => (a as { is_sensitive?: boolean }).is_sensitive).length,
        },
      },
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
