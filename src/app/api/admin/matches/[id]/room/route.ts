import { NextResponse, type NextRequest } from "next/server";
import { logAdminAudit, requireAdminActor } from "@/lib/auth";
import { encryptRoomSecret, isRoomEncryptionConfigured } from "@/lib/crypto";
import { isSupabaseConfigured } from "@/lib/env";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
  verifyCsrfOrigin,
} from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";
import { roomReleaseSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:room:${ip}`, limit: 30, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const actor = await requireAdminActor();
  if (!actor) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }
  if (!isRoomEncryptionConfigured()) {
    return NextResponse.json(
      { error: "ROOM_SECRET_ENCRYPTION_KEY (32-byte base64) is required before saving room secrets." },
      { status: 503 },
    );
  }

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = roomReleaseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const sb = getServiceSupabase();
  const { data: match } = await sb.from("matches").select("id, room_released").eq("id", id).maybeSingle();
  if (!match) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const roomIdEncrypted = encryptRoomSecret(parsed.data.room_id);
  const roomPasswordEncrypted = encryptRoomSecret(parsed.data.room_password);

  const { error: secretError } = await sb.from("match_room_secrets").upsert(
    {
      match_id: id,
      room_id_encrypted: roomIdEncrypted,
      room_password_encrypted: roomPasswordEncrypted,
      updated_by_player_id: actor.playerId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "match_id" },
  );

  if (secretError) {
    return NextResponse.json({ error: "Failed to save encrypted room credentials." }, { status: 500 });
  }

  const { error: matchError } = await sb
    .from("matches")
    .update({
      room_released: parsed.data.release,
      room_released_at: parsed.data.release ? new Date().toISOString() : null,
    })
    .eq("id", id);

  if (matchError) {
    return NextResponse.json({ error: "Failed to update release flag." }, { status: 500 });
  }

  // Audit records flag changes only — NEVER logs plaintext or ciphertext secrets
  await logAdminAudit({
    actor,
    action: parsed.data.release ? "room_release" : "room_update",
    entityType: "matches",
    entityId: id,
    beforeState: { room_released: match.room_released },
    afterState: { room_released: parsed.data.release },
  });

  return NextResponse.json(
    { ok: true, match_id: id, room_released: parsed.data.release },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
