import crypto from "crypto";
import { after, NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { authorizeAdminApi, logAdminAudit } from "@/lib/auth";
import { formatDbError } from "@/lib/db-errors";
import {
  collectTournamentRecipients,
  enqueueEmails,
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
import { formatIST } from "@/lib/utils";
import { tournamentCancelSchema, tournamentPostponeSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("duplicate") }),
  z.object({ action: z.literal("cancel") }).merge(tournamentCancelSchema),
  z.object({ action: z.literal("postpone") }).merge(tournamentPostponeSchema),
  z.object({ action: z.literal("toggle_lock"), locked: z.boolean() }),
  z.object({ action: z.literal("toggle_publish_results"), published: z.boolean() }),
]);

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:tact:${ip}`, limit: 25, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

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
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const requiredAction =
    parsed.data.action === "duplicate"
      ? "add"
      : parsed.data.action === "toggle_publish_results" || parsed.data.action === "toggle_lock"
        ? "publish"
        : "edit";

  const authRes = await authorizeAdminApi({
    area: "tournaments",
    action: requiredAction,
    tournamentId: id,
  });
  if (!authRes.ok) return authRes.response;
  const { actor } = authRes;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  const sb = getServiceSupabase();
  const { data: tRow } = await sb.from("tournaments").select("*").eq("id", id).maybeSingle();
  if (!tRow) return NextResponse.json({ error: "Tournament not found." }, { status: 404 });

  if (parsed.data.action === "duplicate") {
    const copyPayload = { ...(tRow as Record<string, unknown>) };
    delete copyPayload.id;
    delete copyPayload.created_at;
    delete copyPayload.updated_at;
    delete copyPayload.deleted_at;
    delete copyPayload.deleted_by;
    delete copyPayload.room_released;
    delete copyPayload.room_released_at;
    delete copyPayload.room_release_at;
    delete copyPayload.room_revision;
    copyPayload.slug = `${String(tRow.slug).slice(0, 68)}-copy-${crypto.randomUUID().slice(0, 6)}`;
    copyPayload.title = `${String(tRow.title)} (Copy)`;
    copyPayload.status = "draft";
    copyPayload.is_sample = Boolean(tRow.is_sample);

    const { data: copy, error } = await sb
      .from("tournaments")
      .insert(copyPayload)
      .select("*")
      .single();
    if (error) {
      const fmt = formatDbError(error, "tournaments");
      return NextResponse.json({ error: fmt.message }, { status: fmt.status });
    }
    revalidateForResource("tournaments");
    await logAdminAudit({
      actor,
      action: "tournament_duplicate",
      entityType: "tournaments",
      entityId: String(copy.id),
      afterState: { source_id: id, slug: copy.slug },
      ipAddress: ip,
      userAgent: getUserAgent(request),
      summary: `Duplicated tournament '${String(tRow.title)}'`,
    });
    return NextResponse.json({ ok: true, data: copy }, { status: 201 });
  }

  if (parsed.data.action === "toggle_lock") {
    const { data, error } = await sb
      .from("tournaments")
      .update({ results_locked: parsed.data.locked })
      .eq("id", id)
      .select("*")
      .single();
    if (error) {
      const fmt = formatDbError(error, "tournaments");
      return NextResponse.json({ error: fmt.message }, { status: fmt.status });
    }
    await sb.from("matches").update({ results_locked: parsed.data.locked }).eq("tournament_id", id);
    await logAdminAudit({
      actor,
      action: parsed.data.locked ? "results_lock" : "results_unlock",
      entityType: "tournaments",
      entityId: id,
      ipAddress: ip,
      userAgent: getUserAgent(request),
      summary: `${parsed.data.locked ? "Locked" : "Unlocked"} results for ${String(tRow.title)}`,
    });
    return NextResponse.json({ ok: true, data }, { status: 200 });
  }

  if (parsed.data.action === "toggle_publish_results") {
    const { data, error } = await sb
      .from("tournaments")
      .update({ results_published: parsed.data.published })
      .eq("id", id)
      .select("*")
      .single();
    if (error) {
      const fmt = formatDbError(error, "tournaments");
      return NextResponse.json({ error: fmt.message }, { status: fmt.status });
    }
    await sb.from("scores").update({ is_published: parsed.data.published }).eq("tournament_id", id);
    revalidateForResource("scores");
    await logAdminAudit({
      actor,
      action: parsed.data.published ? "results_publish" : "results_unpublish",
      entityType: "tournaments",
      entityId: id,
      ipAddress: ip,
      userAgent: getUserAgent(request),
      summary: `${parsed.data.published ? "Published" : "Unpublished"} results for ${String(tRow.title)}`,
    });
    return NextResponse.json({ ok: true, data }, { status: 200 });
  }

  if (parsed.data.action === "cancel") {
    const { reason, notify_players: notifyPlayers } = parsed.data;
    const { data, error } = await sb
      .from("tournaments")
      .update({ status: "cancelled", closed_reason: reason })
      .eq("id", id)
      .select("*")
      .single();
    if (error) {
      const fmt = formatDbError(error, "tournaments");
      return NextResponse.json({ error: fmt.message }, { status: fmt.status });
    }

    let queued = 0;
    if (notifyPlayers) {
      const { tournamentTitle, recipients } = await collectTournamentRecipients({
        tournamentId: id,
        recipientScope: "approved_and_pending",
      });
      const enq = await enqueueEmails(
        recipients.map((r) => ({
          idempotencyKey: `tournament_cancelled:${id}:${r.email}`,
          eventType: "tournament_cancelled",
          recipientEmail: r.email,
          recipientName: r.name,
          recipientPlayerId: r.playerId,
          tournamentId: id,
          subject: `Tournament Cancelled — ${tournamentTitle}`,
          payload: { tournament_title: tournamentTitle, message: reason },
          createdByClerkId: actor.clerkUserId,
        })),
      );
      queued = enq.queued;
      if (enq.jobIds.length > 0 && isResendConfigured()) {
        after(async () => {
          await processEmailQueue({ jobIds: enq.jobIds, limit: 50 });
        });
      }
    }

    revalidateForResource("tournaments", String(tRow.slug));
    await logAdminAudit({
      actor,
      action: "tournament_cancel",
      entityType: "tournaments",
      entityId: id,
      afterState: { reason, email_queued: queued },
      ipAddress: ip,
      userAgent: getUserAgent(request),
      summary: `Cancelled tournament '${String(tRow.title)}' — ${reason}`,
    });
    return NextResponse.json({ ok: true, data, email_queued: queued }, { status: 200 });
  }

  // Postpone
  const { new_starts_at, new_ends_at, reason, notify_players } = parsed.data;
  const newStartDate = new Date(new_starts_at);
  if (Number.isNaN(newStartDate.getTime())) {
    return NextResponse.json({ error: "Invalid new start date." }, { status: 400 });
  }
  const newStartsIso = newStartDate.toISOString();
  const { data, error } = await sb
    .from("tournaments")
    .update({
      starts_at: newStartsIso,
      ...(new_ends_at ? { ends_at: new Date(new_ends_at).toISOString() } : {}),
      is_postponed: true,
      postponed_reason: reason,
    })
    .eq("id", id)
    .select("*")
    .single();
  if (error) {
    const fmt = formatDbError(error, "tournaments");
    return NextResponse.json({ error: fmt.message }, { status: fmt.status });
  }

  let queued = 0;
  if (notify_players) {
    const { tournamentTitle, recipients } = await collectTournamentRecipients({
      tournamentId: id,
      recipientScope: "approved_and_pending",
    });
    const newTimeIST = formatIST(newStartsIso);
    const enq = await enqueueEmails(
      recipients.map((r) => ({
        idempotencyKey: `tournament_postponed:${id}:${newStartsIso}:${r.email}`,
        eventType: "tournament_postponed",
        recipientEmail: r.email,
        recipientName: r.name,
        recipientPlayerId: r.playerId,
        tournamentId: id,
        subject: `Tournament Postponed — ${tournamentTitle}`,
        payload: {
          tournament_title: tournamentTitle,
          message: reason,
          new_time_ist: newTimeIST,
        },
        createdByClerkId: actor.clerkUserId,
      })),
    );
    queued = enq.queued;
    if (enq.jobIds.length > 0 && isResendConfigured()) {
      after(async () => {
        await processEmailQueue({ jobIds: enq.jobIds, limit: 50 });
      });
    }
  }

  revalidateForResource("tournaments", String(tRow.slug));
  await logAdminAudit({
    actor,
    action: "tournament_postpone",
    entityType: "tournaments",
    entityId: id,
    afterState: { new_starts_at: newStartsIso, reason, email_queued: queued },
    ipAddress: ip,
    userAgent: getUserAgent(request),
    summary: `Postponed tournament '${String(tRow.title)}' to ${formatIST(newStartsIso)}`,
  });
  return NextResponse.json({ ok: true, data, email_queued: queued }, { status: 200 });
}
