import { NextResponse, type NextRequest } from "next/server";
import { getSessionActor } from "@/lib/auth";
import { decryptRoomSecret } from "@/lib/crypto";
import { isSupabaseConfigured } from "@/lib/env";
import { checkRoomViewerAccess } from "@/lib/room-access";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:troom:get:${ip}`, limit: 30, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const actor = await getSessionActor();
  if (!actor) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Room service unavailable." }, { status: 503 });
  }

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const sb = getServiceSupabase();
  const { data: tournament, error } = await sb
    .from("tournaments")
    .select("id, game_id, room_released, room_released_at, room_release_at, room_revision, room_rules_reminder")
    .eq("id", id)
    .maybeSingle();

  if (error || !tournament) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const access = await checkRoomViewerAccess({
    actor,
    tournamentId: id,
    gameId: tournament.game_id ? String(tournament.game_id) : null,
    roomReleased: Boolean(tournament.room_released),
    releaseAt: (tournament as { room_release_at?: string | null }).room_release_at ?? null,
  });

  if (!access.allowed) {
    return NextResponse.json(
      { error: access.reason ?? "Access denied." },
      { status: access.status, headers: { "Cache-Control": "no-store, private", Vary: "Cookie" } },
    );
  }

  const { data: secretRow } = await sb
    .from("tournament_room_secrets")
    .select("room_id_encrypted, room_password_encrypted, updated_at")
    .eq("tournament_id", id)
    .maybeSingle();

  if (!secretRow) {
    return NextResponse.json(
      { error: "Room credentials are not set yet." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    return NextResponse.json(
      {
        tournament_id: id,
        room_id: decryptRoomSecret(String(secretRow.room_id_encrypted)),
        room_password: decryptRoomSecret(String(secretRow.room_password_encrypted)),
        released_at: tournament.room_released_at,
        revision: Number((tournament as { room_revision?: number }).room_revision ?? 1),
        rules_reminder: (tournament as { room_rules_reminder?: string | null }).room_rules_reminder ?? "",
        updated_at: secretRow.updated_at,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, no-cache, private, max-age=0",
          Pragma: "no-cache",
          Vary: "Cookie",
        },
      },
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to decrypt room credentials." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
