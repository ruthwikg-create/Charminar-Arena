import { decryptRoomSecret, isRoomEncryptionConfigured } from "@/lib/crypto";
import {
  isResendSandboxSender,
  renderRegistrationEmailHtml,
  renderRoomEmailHtml,
  renderScheduleChangeEmailHtml,
  renderSuspensionEmailHtml,
  renderTournamentNoticeEmailHtml,
  sendSingleEmail,
  type RoomEmailSummary,
} from "@/lib/email";
import { isResendConfigured, isSupabaseConfigured, publicEnv } from "@/lib/env";
import { getServiceSupabase } from "@/lib/supabase";
import { formatIST } from "@/lib/utils";

export type EmailEventType =
  | "room_released"
  | "room_updated"
  | "registration_approved"
  | "registration_rejected"
  | "registration_waitlisted"
  | "registration_disqualified"
  | "schedule_change"
  | "suspension_notice"
  | "tournament_cancelled"
  | "tournament_postponed"
  | "announcement";

export interface EnqueueEmailInput {
  idempotencyKey: string;
  eventType: EmailEventType;
  recipientEmail: string;
  recipientName?: string;
  recipientPlayerId?: string | null;
  tournamentId?: string | null;
  matchId?: string | null;
  subject: string;
  /**
   * NEVER place plaintext room_id or room_password inside payload!
   * Room emails store only metadata (delivery_mode, revision, rules_reminder, etc.)
   * and decrypt from the encrypted secrets table strictly inside the send worker.
   */
  payload: Record<string, unknown>;
  createdByClerkId?: string | null;
}

const RETRY_BACKOFF_MINUTES = [1, 5, 15];

/** Enqueues individual email jobs safely with idempotency deduplication (never sends twice). */
export async function enqueueEmails(inputs: EnqueueEmailInput[]): Promise<{
  queued: number;
  skippedDuplicate: number;
  jobIds: string[];
}> {
  if (!isSupabaseConfigured() || inputs.length === 0) {
    return { queued: 0, skippedDuplicate: 0, jobIds: [] };
  }
  const sb = getServiceSupabase();
  const seenKeys = new Set<string>();
  const rows: Array<Record<string, unknown>> = [];

  for (const item of inputs) {
    const cleanEmail = item.recipientEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) continue;
    if (seenKeys.has(item.idempotencyKey)) continue;
    seenKeys.add(item.idempotencyKey);

    // Defense-in-depth: strip any accidental room secrets before persistence
    const safePayload = { ...item.payload };
    delete safePayload.room_id;
    delete safePayload.room_password;
    delete safePayload.roomId;
    delete safePayload.roomPassword;

    rows.push({
      idempotency_key: item.idempotencyKey.slice(0, 240),
      event_type: item.eventType,
      recipient_email: cleanEmail,
      recipient_name: (item.recipientName ?? "").slice(0, 120),
      recipient_player_id: item.recipientPlayerId ?? null,
      tournament_id: item.tournamentId ?? null,
      match_id: item.matchId ?? null,
      subject: item.subject.replace(/[\r\n]+/g, " ").slice(0, 180),
      payload: safePayload,
      status: "queued",
      attempts: 0,
      max_attempts: 3,
      next_attempt_at: new Date().toISOString(),
      created_by_clerk_id: item.createdByClerkId ?? null,
    });
  }

  if (rows.length === 0) {
    return { queued: 0, skippedDuplicate: 0, jobIds: [] };
  }

  // Upsert with ignoreDuplicates so the same release never creates duplicate jobs
  const { data, error } = await sb
    .from("email_jobs")
    .upsert(rows, { onConflict: "idempotency_key", ignoreDuplicates: true })
    .select("id");

  if (error) {
    console.error("Failed to enqueue email jobs:", error.code ?? error.message);
    return { queued: 0, skippedDuplicate: 0, jobIds: [] };
  }

  const insertedIds = (data ?? []).map((r) => String(r.id));
  return {
    queued: insertedIds.length,
    skippedDuplicate: Math.max(0, rows.length - insertedIds.length),
    jobIds: insertedIds,
  };
}

/** Collects approved (and optionally pending) non-suspended players for a tournament. */
export async function collectTournamentRecipients(params: {
  tournamentId: string;
  recipientScope: "approved" | "approved_and_pending" | "all";
}): Promise<{
  tournamentTitle: string;
  gameName: string;
  recipients: Array<{ playerId: string; email: string; name: string; teamName: string }>;
}> {
  const sb = getServiceSupabase();
  const allowedStatuses =
    params.recipientScope === "approved"
      ? ["approved"]
      : params.recipientScope === "approved_and_pending"
        ? ["approved", "pending"]
        : ["approved", "pending", "waitlisted"];

  const [{ data: tRow }, { data: regs }] = await Promise.all([
    sb.from("tournaments").select("id, title, game_id").eq("id", params.tournamentId).maybeSingle(),
    sb
      .from("registrations")
      .select("id, team_name, captain_player_id, status")
      .eq("tournament_id", params.tournamentId)
      .in("status", allowedStatuses)
      .is("deleted_at", null),
  ]);

  let gameName = "Tournament Lobby";
  if (tRow?.game_id) {
    const { data: g } = await sb
      .from("games")
      .select("name")
      .eq("id", tRow.game_id)
      .maybeSingle();
    if (g?.name) gameName = String(g.name);
  }

  const regRows = regs ?? [];
  const regIds = regRows.map((r) => String(r.id));
  const playerTeamMap = new Map<string, string>();
  const teamByRegId = new Map<string, string>();

  for (const r of regRows) {
    const tName = String(r.team_name ?? "Team");
    teamByRegId.set(String(r.id), tName);
    if (r.captain_player_id) {
      playerTeamMap.set(String(r.captain_player_id), tName);
    }
  }

  if (regIds.length > 0) {
    const { data: rosterRows } = await sb
      .from("registration_players")
      .select("registration_id, player_id")
      .in("registration_id", regIds)
      .eq("is_active", true);

    for (const rp of rosterRows ?? []) {
      if (rp.player_id && !playerTeamMap.has(String(rp.player_id))) {
        playerTeamMap.set(
          String(rp.player_id),
          teamByRegId.get(String(rp.registration_id)) ?? "Team",
        );
      }
    }
  }

  const playerIds = [...playerTeamMap.keys()];
  const recipients: Array<{ playerId: string; email: string; name: string; teamName: string }> = [];
  const seenEmails = new Set<string>();

  if (playerIds.length > 0) {
    const { data: players } = await sb
      .from("players")
      .select("id, display_name, email_private, is_suspended, is_permanent_ban, suspended_until, deleted_at")
      .in("id", playerIds);

    const now = Date.now();
    for (const p of players ?? []) {
      if (p.deleted_at) continue;
      if (p.is_permanent_ban) continue;
      if (p.is_suspended) {
        const exp = p.suspended_until ? new Date(String(p.suspended_until)).getTime() : Infinity;
        if (!Number.isNaN(exp) && exp > now) continue;
      }
      const cleanEmail = typeof p.email_private === "string" ? p.email_private.trim().toLowerCase() : "";
      if (!cleanEmail || !cleanEmail.includes("@") || seenEmails.has(cleanEmail)) continue;
      seenEmails.add(cleanEmail);
      recipients.push({
        playerId: String(p.id),
        email: cleanEmail,
        name: String(p.display_name ?? "Player"),
        teamName: playerTeamMap.get(String(p.id)) ?? "Team",
      });
    }
  }

  return {
    tournamentTitle: String(tRow?.title ?? "Charminar Arena Tournament"),
    gameName,
    recipients,
  };
}

async function buildHtmlForJob(job: {
  id: string;
  event_type: string;
  recipient_name: string;
  tournament_id: string | null;
  match_id: string | null;
  subject: string;
  payload: Record<string, unknown>;
}): Promise<{ ok: true; html: string } | { ok: false; error: string }> {
  const sb = getServiceSupabase();
  const payload = job.payload ?? {};
  const siteUrl = publicEnv.NEXT_PUBLIC_SITE_URL;

  if (job.event_type === "room_released" || job.event_type === "room_updated") {
    const deliveryMode =
      payload.delivery_mode === "login_to_view" ? "login_to_view" : "include_credentials";

    let roomId = "";
    let roomPassword = "";
    if (deliveryMode === "include_credentials") {
      if (!isRoomEncryptionConfigured()) {
        return { ok: false, error: "ROOM_SECRET_ENCRYPTION_KEY is missing on server." };
      }
      const secretTable = job.match_id ? "match_room_secrets" : "tournament_room_secrets";
      const keyCol = job.match_id ? "match_id" : "tournament_id";
      const keyVal = job.match_id ?? job.tournament_id;
      if (!keyVal) return { ok: false, error: "Room email missing match/tournament reference." };

      const { data: sec } = await sb
        .from(secretTable)
        .select("room_id_encrypted, room_password_encrypted")
        .eq(keyCol, keyVal)
        .maybeSingle();

      if (!sec) return { ok: false, error: "Encrypted room credentials no longer exist." };
      try {
        roomId = decryptRoomSecret(String(sec.room_id_encrypted));
        roomPassword = decryptRoomSecret(String(sec.room_password_encrypted));
      } catch {
        return { ok: false, error: "Unable to decrypt room credentials." };
      }
    }

    return {
      ok: true,
      html: renderRoomEmailHtml({
        recipientName: job.recipient_name,
        teamName: String(payload.team_name ?? "Approved Squad"),
        gameName: String(payload.game_name ?? "Tournament Lobby"),
        tournamentTitle: String(payload.tournament_title ?? "Charminar Arena"),
        matchTitle: String(payload.match_title ?? "Tournament Lobby"),
        stage: String(payload.stage ?? ""),
        startsAtIST: String(payload.starts_at_ist ?? "TBA"),
        rulesReminder: String(payload.rules_reminder ?? ""),
        isUpdate: job.event_type === "room_updated",
        deliveryMode,
        roomId,
        roomPassword,
        siteUrl,
      }),
    };
  }

  if (job.event_type.startsWith("registration_")) {
    const status = job.event_type.replace("registration_", "") as
      | "approved"
      | "rejected"
      | "waitlisted"
      | "disqualified";
    return {
      ok: true,
      html: renderRegistrationEmailHtml({
        teamName: String(payload.team_name ?? "Team"),
        tournamentTitle: String(payload.tournament_title ?? "Tournament"),
        status,
        reviewNote: typeof payload.review_note === "string" ? payload.review_note : null,
        siteUrl,
      }),
    };
  }

  if (job.event_type === "schedule_change") {
    return {
      ok: true,
      html: renderScheduleChangeEmailHtml({
        tournamentTitle: String(payload.tournament_title ?? "Tournament"),
        matchTitle: String(payload.match_title ?? "Match"),
        oldTimeIST: typeof payload.old_time_ist === "string" ? payload.old_time_ist : undefined,
        newTimeIST: String(payload.new_time_ist ?? "TBA"),
        reason: typeof payload.reason === "string" ? payload.reason : undefined,
      }),
    };
  }

  if (job.event_type === "suspension_notice") {
    return {
      ok: true,
      html: renderSuspensionEmailHtml({
        displayName: job.recipient_name,
        reason: String(payload.reason ?? "Rule violation"),
        isPermanent: Boolean(payload.is_permanent),
        untilIST: typeof payload.until_ist === "string" ? payload.until_ist : null,
      }),
    };
  }

  if (
    job.event_type === "tournament_cancelled" ||
    job.event_type === "tournament_postponed" ||
    job.event_type === "announcement"
  ) {
    const kind =
      job.event_type === "tournament_cancelled"
        ? "cancelled"
        : job.event_type === "tournament_postponed"
          ? "postponed"
          : "announcement";
    return {
      ok: true,
      html: renderTournamentNoticeEmailHtml({
        tournamentTitle: String(payload.tournament_title ?? "Tournament"),
        kind,
        subject: job.subject,
        message: String(payload.message ?? ""),
        newTimeIST: typeof payload.new_time_ist === "string" ? payload.new_time_ist : null,
      }),
    };
  }

  return { ok: false, error: `Unknown email event type: ${job.event_type}` };
}

/**
 * Processes due queued/retrying email jobs in small batches with retries and backoff.
 * Safe to invoke from Next.js `after()`, cron routes, or admin "Process Queue" button.
 */
export async function processEmailQueue(options?: {
  limit?: number;
  jobIds?: string[];
}): Promise<{ processed: number; sent: number; failed: number; skippedNotConfigured: boolean }> {
  if (!isSupabaseConfigured()) {
    return { processed: 0, sent: 0, failed: 0, skippedNotConfigured: true };
  }
  if (!isResendConfigured()) {
    return { processed: 0, sent: 0, failed: 0, skippedNotConfigured: true };
  }

  const sb = getServiceSupabase();
  const nowIso = new Date().toISOString();
  let query = sb
    .from("email_jobs")
    .select("*")
    .eq("status", "queued")
    .lte("next_attempt_at", nowIso)
    .order("created_at", { ascending: true })
    .limit(options?.limit ?? 25);

  if (options?.jobIds && options.jobIds.length > 0) {
    query = query.in("id", options.jobIds);
  }

  const { data: jobs, error } = await query;
  if (error || !jobs || jobs.length === 0) {
    return { processed: 0, sent: 0, failed: 0, skippedNotConfigured: false };
  }

  let processed = 0;
  let sent = 0;
  let failed = 0;

  for (const rawJob of jobs) {
    const jobId = String(rawJob.id);
    // Claim atomically so concurrent workers never send the same job twice
    const { data: claimed } = await sb
      .from("email_jobs")
      .update({ status: "sending", attempts: Number(rawJob.attempts ?? 0) + 1 })
      .eq("id", jobId)
      .eq("status", "queued")
      .select("*")
      .maybeSingle();

    if (!claimed) continue;
    processed += 1;

    const attempts = Number(claimed.attempts ?? 1);
    const maxAttempts = Number(claimed.max_attempts ?? 3);

    const built = await buildHtmlForJob({
      id: jobId,
      event_type: String(claimed.event_type),
      recipient_name: String(claimed.recipient_name ?? ""),
      tournament_id: claimed.tournament_id ? String(claimed.tournament_id) : null,
      match_id: claimed.match_id ? String(claimed.match_id) : null,
      subject: String(claimed.subject ?? "Charminar Arena Update"),
      payload: (claimed.payload ?? {}) as Record<string, unknown>,
    });

    if (!built.ok) {
      await sb
        .from("email_jobs")
        .update({ status: "failed", last_error: built.error.slice(0, 300) })
        .eq("id", jobId);
      failed += 1;
      continue;
    }

    const res = await sendSingleEmail({
      to: String(claimed.recipient_email),
      subject: String(claimed.subject),
      html: built.html,
      idempotencyKey: `${String(claimed.idempotency_key)}:a${attempts}`,
    });

    if (res.ok) {
      await sb
        .from("email_jobs")
        .update({
          status: "sent",
          provider_message_id: res.providerMessageId ?? null,
          sent_at: new Date().toISOString(),
          last_error: null,
        })
        .eq("id", jobId);
      sent += 1;
    } else if (attempts < maxAttempts && !res.skippedNotConfigured) {
      const waitMins = RETRY_BACKOFF_MINUTES[Math.min(attempts - 1, RETRY_BACKOFF_MINUTES.length - 1)] ?? 15;
      const nextAt = new Date(Date.now() + waitMins * 60_000).toISOString();
      await sb
        .from("email_jobs")
        .update({
          status: "queued",
          next_attempt_at: nextAt,
          last_error: (res.error ?? "Temporary send error").slice(0, 300),
        })
        .eq("id", jobId);
      failed += 1;
    } else {
      await sb
        .from("email_jobs")
        .update({
          status: "failed",
          last_error: (res.error ?? "Delivery failed").slice(0, 300),
        })
        .eq("id", jobId);
      failed += 1;
    }
  }

  return { processed, sent, failed, skippedNotConfigured: false };
}

/**
 * Convenience helper to enqueue room release/update emails strictly without storing credentials in DB.
 */
export async function enqueueRoomReleaseEmails(params: {
  tournamentId: string;
  matchId: string | null;
  matchTitle: string;
  stage: string;
  startsAt: string | null;
  revision: number;
  isUpdate: boolean;
  deliveryMode: "include_credentials" | "login_to_view";
  rulesReminder: string;
  recipientScope: "approved" | "approved_and_pending";
  createdByClerkId: string;
}): Promise<RoomEmailSummary & { jobIds: string[] }> {
  const { tournamentTitle, gameName, recipients } = await collectTournamentRecipients({
    tournamentId: params.tournamentId,
    recipientScope: params.recipientScope,
  });

  const eventType: EmailEventType = params.isUpdate ? "room_updated" : "room_released";
  const scopeKey = params.matchId ? `m:${params.matchId}` : `t:${params.tournamentId}`;
  const startsAtIST = params.startsAt ? formatIST(params.startsAt) : "TBA (IST)";
  const subjectPrefix = params.isUpdate
    ? "UPDATED: Your tournament room ID and password"
    : "Your tournament room ID and password";

  const enq = await enqueueEmails(
    recipients.map((r) => ({
      idempotencyKey: `${eventType}:${scopeKey}:v${params.revision}:${r.email}`,
      eventType,
      recipientEmail: r.email,
      recipientName: r.name,
      recipientPlayerId: r.playerId,
      tournamentId: params.tournamentId,
      matchId: params.matchId,
      subject: `${subjectPrefix} — ${tournamentTitle}${params.matchId ? ` (${params.matchTitle})` : ""}`,
      payload: {
        team_name: r.teamName,
        game_name: gameName,
        tournament_title: tournamentTitle,
        match_title: params.matchTitle,
        stage: params.stage,
        starts_at_ist: startsAtIST,
        rules_reminder: params.rulesReminder,
        delivery_mode: params.deliveryMode,
        room_revision: params.revision,
      },
      createdByClerkId: params.createdByClerkId,
    })),
  );

  return {
    configured: isResendConfigured(),
    sandboxSender: isResendSandboxSender(),
    recipients: recipients.length,
    queued: enq.queued,
    sent: 0,
    failed: 0,
    skippedDuplicate: enq.skippedDuplicate,
    jobIds: enq.jobIds,
  };
}
