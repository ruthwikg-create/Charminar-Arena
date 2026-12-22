import { after, NextResponse, type NextRequest } from "next/server";
import { authorizeAdminApi, logAdminAudit } from "@/lib/auth";
import { encryptRoomSecret, isRoomEncryptionConfigured } from "@/lib/crypto";
import { formatDbError } from "@/lib/db-errors";
import { enqueueRoomReleaseEmails, processEmailQueue } from "@/lib/email-queue";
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
  const rl = await checkRateLimit({ key: `api:admin:troom:${ip}`, limit: 30, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const preAuth = await authorizeAdminApi({
    area: "rooms",
    action: "manage_rooms",
    tournamentId: id,
  });
  if (!preAuth.ok) return preAuth.response;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }
  if (!isRoomEncryptionConfigured()) {
    return NextResponse.json(
      { error: "ROOM_SECRET_ENCRYPTION_KEY (32-byte base64) is required." },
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
  const { data: tournament } = await sb
    .from("tournaments")
    .select("id, title, game_id, starts_at, room_released, room_revision")
    .eq("id", id)
    .maybeSingle();

  if (!tournament) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const scopedAuth = await authorizeAdminApi({
    area: "rooms",
    action: "manage_rooms",
    tournamentId: id,
    gameId: tournament.game_id ? String(tournament.game_id) : null,
  });
  if (!scopedAuth.ok) return scopedAuth.response;
  const { actor } = scopedAuth;

  const prevRevision = Number((tournament as { room_revision?: number }).room_revision ?? 0);
  const isUpdate = Boolean(tournament.room_released) && prevRevision > 0;
  const nextRevision = prevRevision + 1;

  const releaseAtIso =
    parsed.data.release_at && !Number.isNaN(new Date(parsed.data.release_at).getTime())
      ? new Date(parsed.data.release_at).toISOString()
      : null;

  const { error: secretError } = await sb.from("tournament_room_secrets").upsert(
    {
      tournament_id: id,
      room_id_encrypted: encryptRoomSecret(parsed.data.room_id),
      room_password_encrypted: encryptRoomSecret(parsed.data.room_password),
      room_revision: nextRevision,
      release_at: releaseAtIso,
      rules_reminder: parsed.data.rules_reminder ?? "",
      delivery_mode: parsed.data.delivery_mode,
      updated_by_player_id: actor.playerId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "tournament_id" },
  );

  if (secretError) {
    const fmt = formatDbError(secretError, "tournament_room_secrets");
    return NextResponse.json({ error: fmt.message, code: fmt.code }, { status: fmt.status });
  }

  const releasedNow = parsed.data.release;
  const { error: tError } = await sb
    .from("tournaments")
    .update({
      room_released: releasedNow,
      room_released_at: releasedNow ? new Date().toISOString() : null,
      room_release_at: releaseAtIso,
      room_revision: nextRevision,
      room_rules_reminder: parsed.data.rules_reminder || null,
    })
    .eq("id", id);

  if (tError) {
    const fmt = formatDbError(tError, "tournaments");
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

  const shouldQueueEmail =
    releasedNow &&
    parsed.data.send_email &&
    (!releaseAtIso || new Date(releaseAtIso).getTime() <= Date.now());

  if (shouldQueueEmail) {
    const enq = await enqueueRoomReleaseEmails({
      tournamentId: id,
      matchId: null,
      matchTitle: "Tournament Lobby",
      stage: "Main Lobby",
      startsAt: tournament.starts_at ? String(tournament.starts_at) : null,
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

  revalidateForResource("tournaments");
  revalidateForResource("matches");

  await logAdminAudit({
    actor,
    action: isUpdate ? "room_update" : releasedNow ? "room_release" : "room_save_draft",
    entityType: "tournaments",
    entityId: id,
    beforeState: { room_released: tournament.room_released, room_revision: prevRevision },
    afterState: {
      room_released: releasedNow,
      room_release_at: releaseAtIso,
      room_revision: nextRevision,
      delivery_mode: parsed.data.delivery_mode,
      email_recipients: emailSummary?.recipients ?? 0,
      email_queued: emailSummary?.queued ?? 0,
    },
    ipAddress: ip,
    userAgent: getUserAgent(request),
    summary: `${isUpdate ? "Updated" : releasedNow ? "Released" : "Saved"} tournament room for ${String(tournament.title ?? id)} (rev ${nextRevision})`,
    sensitive: releasedNow,
  });

  return NextResponse.json(
    {
      ok: true,
      tournament_id: id,
      room_released: releasedNow,
      room_release_at: releaseAtIso,
      room_revision: nextRevision,
      email: emailSummary,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
