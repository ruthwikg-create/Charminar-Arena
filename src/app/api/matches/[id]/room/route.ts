import { NextResponse, type NextRequest } from "next/server";
import { getSessionActor } from "@/lib/auth";
import { decryptRoomSecret } from "@/lib/crypto";
import { isSupabaseConfigured } from "@/lib/env";
import { checkRoomViewerAccess } from "@/lib/room-access";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

/**
 * Private Match Room ID & Password endpoint.
 * Strictly gated by `checkRoomViewerAccess`:
 *   - Must be authenticated.
 *   - Must NOT be suspended/banned.
 *   - Must be approved for this tournament (and competing team for bracket matches),
 *     AND match must be released & past `release_at` — OR authorized rooms staff with 2FA.
 * Never logs, caches, or exposes credentials to anyone else.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:room:get:${ip}`, limit: 30, windowSeconds: 60 });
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
  let { data: match, error: matchErr } = await sb
    .from("matches")
    .select(
      "id, tournament_id, room_released, room_released_at, room_release_at, room_revision, room_rules_reminder, team_a_id, team_b_id, tournament:tournaments(game_id)",
    )
    .eq("id", id)
    .maybeSingle();

  // Fallback before migration 0005 adds room_release_at / room_revision columns
  if (matchErr && (matchErr.code === "PGRST204" || matchErr.code === "42703")) {
    const legacy = await sb
      .from("matches")
      .select("id, tournament_id, room_released, room_released_at, team_a_id, team_b_id")
      .eq("id", id)
      .maybeSingle();
    match = legacy.data as typeof match;
    matchErr = legacy.error;
  }

  if (matchErr || !match) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const gameId =
    (match as unknown as { tournament?: { game_id?: string | null } }).tournament?.game_id ?? null;

  const access = await checkRoomViewerAccess({
    actor,
    tournamentId: String(match.tournament_id),
    gameId,
    roomReleased: Boolean(match.room_released),
    releaseAt: (match as { room_release_at?: string | null }).room_release_at ?? null,
    teamAId: match.team_a_id ? String(match.team_a_id) : null,
    teamBId: match.team_b_id ? String(match.team_b_id) : null,
  });

  if (!access.allowed) {
    return NextResponse.json(
      { error: access.reason ?? "Access denied." },
      { status: access.status, headers: { "Cache-Control": "no-store, private", Vary: "Cookie" } },
    );
  }

  const { data: secretRow } = await sb
    .from("match_room_secrets")
    .select("room_id_encrypted, room_password_encrypted, updated_at")
    .eq("match_id", match.id)
    .maybeSingle();

  if (!secretRow) {
    return NextResponse.json(
      { error: "Room credentials are not set yet." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const room_id = decryptRoomSecret(String(secretRow.room_id_encrypted));
    const room_password = decryptRoomSecret(String(secretRow.room_password_encrypted));
    return NextResponse.json(
      {
        match_id: match.id,
        room_id,
        room_password,
        released_at: match.room_released_at,
        revision: Number((match as { room_revision?: number }).room_revision ?? 1),
        rules_reminder: (match as { room_rules_reminder?: string | null }).room_rules_reminder ?? "",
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
      { error: "Unable to decrypt room credentials. Contact an administrator." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
