import { NextResponse, type NextRequest } from "next/server";
import { getSessionActor } from "@/lib/auth";
import { decryptRoomSecret } from "@/lib/crypto";
import { isSupabaseConfigured } from "@/lib/env";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

/**
 * Private Room ID & Password endpoint.
 * Strictly accessible ONLY to:
 *   1) Admins, OR
 *   2) Players whose registration in that match's tournament is status === 'approved'
 *      AND the match has room_released === true.
 * Never logs or caches plaintext credentials.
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
  const { data: match } = await sb
    .from("matches")
    .select("id, tournament_id, room_released, room_released_at")
    .eq("id", id)
    .maybeSingle();

  if (!match) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  if (actor.role !== "admin") {
    if (!match.room_released) {
      return NextResponse.json(
        { error: "Room credentials have not been released yet." },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }

    if (!actor.playerId) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }

    // Confirm caller belongs to an APPROVED registration in this tournament
    const { data: regPlayer } = await sb
      .from("registration_players")
      .select("registration_id, registration:registrations!inner(status, tournament_id)")
      .eq("player_id", actor.playerId)
      .eq("tournament_id", match.tournament_id)
      .eq("is_active", true)
      .limit(10);

    const isApproved = (regPlayer ?? []).some((row) => {
      const reg = (row as unknown as { registration?: { status?: string } }).registration;
      return reg?.status === "approved";
    });

    if (!isApproved) {
      // Check if captain directly
      const { data: capReg } = await sb
        .from("registrations")
        .select("id")
        .eq("tournament_id", match.tournament_id)
        .eq("captain_player_id", actor.playerId)
        .eq("status", "approved")
        .maybeSingle();

      if (!capReg) {
        return NextResponse.json(
          { error: "Only approved participants can view room credentials." },
          { status: 403, headers: { "Cache-Control": "no-store" } },
        );
      }
    }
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
    const room_id = decryptRoomSecret(secretRow.room_id_encrypted as string);
    const room_password = decryptRoomSecret(secretRow.room_password_encrypted as string);
    return NextResponse.json(
      {
        match_id: match.id,
        room_id,
        room_password,
        released_at: match.room_released_at,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, private, max-age=0",
          Pragma: "no-cache",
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
