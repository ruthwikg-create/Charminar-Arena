import { after, NextResponse, type NextRequest } from "next/server";
import { authorizeAdminApi, logAdminAudit } from "@/lib/auth";
import { encryptRoomSecret, isRoomEncryptionConfigured } from "@/lib/crypto";
import { formatDbError } from "@/lib/db-errors";
import {
  enqueueRoomReleaseEmails,
  processEmailQueue,
} from "@/lib/email-queue";
import { isResendConfigured, isSupabaseConfigured } from "@/lib/env";
import { revalidateForResource } from "@/lib/revalidate";
import {
  checkRateLimit,
  getClientIp,
  getUserAgent,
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

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  // First ensure caller is staff with 2FA & rooms.manage_rooms permission
  const preAuth = await authorizeAdminApi({ area: "rooms", action: "manage_rooms" });
  if (!preAuth.ok) return preAuth.response;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }
  if (!isRoomEncryptionConfigured()) {
    return NextResponse.json(
      { error: "ROOM_SECRET_ENCRYPTION_KEY (32-byte base64) is required before saving room secrets." },
      { status: 503 },
    );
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
  const { data: match } = await sb
    .from("matches")
    .select("id, tournament_id, title, stage, starts_at, room_released, room_revision, tournament:tournaments(game_id)")
    .eq("id", id)
    .maybeSingle();
  if (!match) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const gameId =
    (match as unknown as { tournament?: { game_id?: string | null } }).tournament?.game_id ?? null;

  // Enforce tournament/game scope for sub-admins
  const scopedAuth = await authorizeAdminApi({
    area: "rooms",
    action: "manage_rooms",
    tournamentId: String(match.tournament_id),
    gameId,
  });
  if (!scopedAuth.ok) return scopedAuth.response;
  const { actor } = scopedAuth;

  const prevRevision = Number((match as { room_revision?: number }).room_revision ?? 0);
  const isUpdate = Boolean(match.room_released) && prevRevision > 0;
  const nextRevision = prevRevision + 1;

  const releaseAtIso =
    parsed.data.release_at && !Number.isNaN(new Date(parsed.data.release_at).getTime())
      ? new Date(parsed.data.release_at).toISOString()
      : null;

  const roomIdEncrypted = encryptRoomSecret(parsed.data.room_id);
  const roomPasswordEncrypted = encryptRoomSecret(parsed.data.room_password);

  // Store encrypted secret (gracefully fallback if 0005 extra cols aren't migrated yet)
  const fullSecret = {
    match_id: id,
    room_id_encrypted: roomIdEncrypted,
    room_password_encrypted: roomPasswordEncrypted,
    room_revision: nextRevision,
    release_at: releaseAtIso,
    rules_reminder: parsed.data.rules_reminder ?? "",
    delivery_mode: parsed.data.delivery_mode,
    updated_by_player_id: actor.playerId,
    updated_at: new Date().toISOString(),
  };

  let { error: secretError } = await sb
    .from("match_room_secrets")
    .upsert(fullSecret, { onConflict: "match_id" });

  if (secretError && (secretError.code === "PGRST204" || secretError.code === "42703")) {
    const retry = await sb.from("match_room_secrets").upsert(
      {
        match_id: id,
        room_id_encrypted: roomIdEncrypted,
        room_password_encrypted: roomPasswordEncrypted,
        updated_by_player_id: actor.playerId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "match_id" },
    );
    secretError = retry.error;
  }

  if (secretError) {
    const fmt = formatDbError(secretError, "match_room_secrets");
    return NextResponse.json({ error: fmt.message, code: fmt.code }, { status: fmt.status });
  }

  const releasedNow = parsed.data.release;
  let { error: matchError } = await sb
    .from("matches")
    .update({
      room_released: releasedNow,
      room_released_at: releasedNow ? new Date().toISOString() : null,
      room_release_at: releaseAtIso,
      room_revision: nextRevision,
      room_rules_reminder: parsed.data.rules_reminder || null,
    })
    .eq("id", id);

  if (matchError && (matchError.code === "PGRST204" || matchError.code === "42703")) {
    const retry = await sb
      .from("matches")
      .update({
        room_released: releasedNow,
        room_released_at: releasedNow ? new Date().toISOString() : null,
      })
      .eq("id", id);
    matchError = retry.error;
  }

  if (matchError) {
    const fmt = formatDbError(matchError, "matches");
    return NextResponse.json({ error: fmt.message, code: fmt.code }, { status: fmt.status });
  }

  let emailSummary: {
    configured: boolean;
    sandboxSender: boolean;
    recipients: number;
    queued: number;
    skippedDuplicate: number;
    deliveryMode: string;
    isUpdate: boolean;
  } | null = null;

  // Send emails when releasing now OR when updating an already-released room
  const shouldQueueEmail =
    releasedNow &&
    parsed.data.send_email &&
    (!releaseAtIso || new Date(releaseAtIso).getTime() <= Date.now());

  if (shouldQueueEmail) {
    const enq = await enqueueRoomReleaseEmails({
      tournamentId: String(match.tournament_id),
      matchId: id,
      matchTitle: String(match.title ?? "Match Lobby"),
      stage: String(match.stage ?? ""),
      startsAt: match.starts_at ? String(match.starts_at) : null,
      revision: nextRevision,
      isUpdate,
      deliveryMode: parsed.data.delivery_mode,
      rulesReminder: parsed.data.rules_reminder ?? "",
      recipientScope: parsed.data.recipient_scope,
      createdByClerkId: actor.clerkUserId,
    });

    emailSummary = {
      configured: isResendConfigured(),
      sandboxSender: enq.sandboxSender,
      recipients: enq.recipients,
      queued: enq.queued,
      skippedDuplicate: enq.skippedDuplicate,
      deliveryMode: parsed.data.delivery_mode,
      isUpdate,
    };

    if (enq.jobIds.length > 0 && isResendConfigured()) {
      after(async () => {
        await processEmailQueue({ jobIds: enq.jobIds });
      });
    }
  }

  revalidateForResource("matches");

  // Audit records flags, revision & delivery counts ONLY — NEVER plaintext, ciphertext, or emails
  await logAdminAudit({
    actor,
    action: isUpdate ? "room_update" : releasedNow ? "room_release" : "room_save_draft",
    entityType: "matches",
    entityId: id,
    beforeState: { room_released: match.room_released, room_revision: prevRevision },
    afterState: {
      room_released: releasedNow,
      room_release_at: releaseAtIso,
      room_revision: nextRevision,
      delivery_mode: parsed.data.delivery_mode,
      send_email: parsed.data.send_email,
      recipient_scope: parsed.data.recipient_scope,
      email_recipients: emailSummary?.recipients ?? 0,
      email_queued: emailSummary?.queued ?? 0,
      email_skipped_duplicate: emailSummary?.skippedDuplicate ?? 0,
    },
    ipAddress: ip,
    userAgent: getUserAgent(request),
    summary: `${isUpdate ? "Updated" : releasedNow ? "Released" : "Saved"} room for match ${String(match.title ?? id)} (rev ${nextRevision})`,
    sensitive: releasedNow,
  });

  return NextResponse.json(
    {
      ok: true,
      match_id: id,
      room_released: releasedNow,
      room_release_at: releaseAtIso,
      room_revision: nextRevision,
      email: emailSummary,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
