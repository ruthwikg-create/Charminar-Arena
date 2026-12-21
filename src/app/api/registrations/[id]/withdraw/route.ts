import { NextResponse, type NextRequest } from "next/server";
import { getSessionActor } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { checkRateLimit, getClientIp, rateLimitResponse, verifyCsrfOrigin } from "@/lib/security";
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
  const rl = await checkRateLimit({ key: `api:regs:withdraw:${ip}`, limit: 20, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const actor = await getSessionActor();
  if (!actor || !actor.playerId) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Service unavailable." }, { status: 503 });
  }

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const sb = getServiceSupabase();
  const { data: existing } = await sb
    .from("registrations")
    .select("id, captain_player_id, status")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  // Ownership check: only the team captain or an admin can withdraw
  if (existing.captain_player_id !== actor.playerId && actor.role !== "admin") {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const { data, error } = await sb
    .from("registrations")
    .update({ status: "withdrawn" })
    .eq("id", id)
    .select("id, status")
    .single();

  if (error) {
    return NextResponse.json({ error: "Could not withdraw registration." }, { status: 500 });
  }

  return NextResponse.json({ data }, { status: 200, headers: { "Cache-Control": "no-store" } });
}
