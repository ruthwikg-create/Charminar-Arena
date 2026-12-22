import { after, NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { authorizeAdminApi, logAdminAudit } from "@/lib/auth";
import { formatDbError } from "@/lib/db-errors";
import { enqueueEmails, processEmailQueue } from "@/lib/email-queue";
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
import { registrationReplacePlayerSchema, registrationStatusSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

const extendedPatchSchema = z.union([
  z.object({ action: z.literal("check_in"), checked_in: z.boolean().default(true) }),
  z.object({ action: z.literal("replace_player") }).merge(registrationReplacePlayerSchema),
  registrationStatusSchema,
]);

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:reg:${ip}`, limit: 60, windowSeconds: 60 });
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
  const parsed = extendedPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid registration payload." }, { status: 400 });
  }

  const preAuth = await authorizeAdminApi({
    area: "registrations",
    action: "status" in parsed.data && parsed.data.status === "disqualified" ? "suspend" : "edit",
  });
  if (!preAuth.ok) return preAuth.response;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  const sb = getServiceSupabase();
  const { data: before } = await sb
    .from("registrations")
    .select(
      "id, status, team_name, tournament_id, captain_player_id, captain:players(id, display_name, email_private), tournament:tournaments(title, game_id)",
    )
    .eq("id", id)
    .maybeSingle();

  if (!before) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const tournamentObj = (before as unknown as { tournament?: { title?: string; game_id?: string | null } }).tournament;
  const scopedAuth = await authorizeAdminApi({
    area: "registrations",
    action: "status" in parsed.data && parsed.data.status === "disqualified" ? "suspend" : "edit",
    tournamentId: String(before.tournament_id),
    gameId: tournamentObj?.game_id ?? null,
  });
  if (!scopedAuth.ok) return scopedAuth.response;
  const { actor } = scopedAuth;

  if ("action" in parsed.data && parsed.data.action === "check_in") {
    const { data: afterData, error } = await sb
      .from("registrations")
      .update({
        checked_in_at: parsed.data.checked_in ? new Date().toISOString() : null,
        checked_in_by: parsed.data.checked_in ? actor.clerkUserId : null,
      })
      .eq("id", id)
      .select("id, status, team_name, checked_in_at")
      .single();
    if (error) {
      const fmt = formatDbError(error, "registrations");
      return NextResponse.json({ error: fmt.message }, { status: fmt.status });
    }
    await logAdminAudit({
      actor,
      action: parsed.data.checked_in ? "registration_check_in" : "registration_uncheck_in",
      entityType: "registrations",
      entityId: id,
      ipAddress: ip,
      userAgent: getUserAgent(request),
      summary: `${parsed.data.checked_in ? "Checked in" : "Unchecked"} ${String(before.team_name)}`,
    });
    return NextResponse.json({ data: afterData }, { status: 200 });
  }

  if ("action" in parsed.data && parsed.data.action === "replace_player") {
    const rp = parsed.data;
    const { data: existingRp } = await sb
      .from("registration_players")
      .select("*")
      .eq("id", rp.registration_player_id)
      .eq("registration_id", id)
      .maybeSingle();
    if (!existingRp) {
      return NextResponse.json({ error: "Roster player not found." }, { status: 404 });
    }
    const { data: updatedRp, error } = await sb
      .from("registration_players")
      .update({
        in_game_name: rp.new_in_game_name,
        in_game_id: rp.new_in_game_id,
        ...(rp.new_player_id !== undefined ? { player_id: rp.new_player_id } : {}),
      })
      .eq("id", rp.registration_player_id)
      .select("*")
      .single();
    if (error) {
      const fmt = formatDbError(error, "registration_players");
      return NextResponse.json({ error: fmt.message }, { status: fmt.status });
    }
    await logAdminAudit({
      actor,
      action: "registration_replace_player",
      entityType: "registrations",
      entityId: id,
      beforeState: existingRp as Record<string, unknown>,
      afterState: { ...(updatedRp as Record<string, unknown>), reason: rp.reason },
      ipAddress: ip,
      userAgent: getUserAgent(request),
      summary: `Replaced roster player in ${String(before.team_name)} (${rp.reason})`,
    });
    return NextResponse.json({ data: updatedRp }, { status: 200 });
  }

  // Status update (approved / rejected / waitlisted / disqualified / pending / withdrawn)
  const { status, review_note, notify_player } = parsed.data;
  const updatePayload: Record<string, unknown> = {
    status,
    review_note: review_note || null,
  };
  if (status === "disqualified") {
    updatePayload.disqualified_at = new Date().toISOString();
    updatePayload.disqualified_reason = review_note || "Disqualified by admin";
  }

  const { data: afterData, error } = await sb
    .from("registrations")
    .update(updatePayload)
    .eq("id", id)
    .select("id, status, team_name, review_note, disqualified_at")
    .single();

  if (error) {
    const fmt = formatDbError(error, "registrations");
    return NextResponse.json({ error: fmt.message, code: fmt.code }, { status: fmt.status });
  }

  const captain = (before as unknown as { captain?: { id?: string; display_name?: string; email_private?: string | null } }).captain;
  if (
    notify_player &&
    before.status !== status &&
    ["approved", "rejected", "waitlisted", "disqualified"].includes(status) &&
    captain?.email_private &&
    tournamentObj?.title
  ) {
    const eventType = `registration_${status}` as
      | "registration_approved"
      | "registration_rejected"
      | "registration_waitlisted"
      | "registration_disqualified";
    const subjectMap: Record<string, string> = {
      approved: `Approved! ${String(before.team_name)} is in ${tournamentObj.title}`,
      rejected: `Registration update — ${tournamentObj.title}`,
      waitlisted: `Waitlisted — ${String(before.team_name)} (${tournamentObj.title})`,
      disqualified: `Disqualified — ${String(before.team_name)} (${tournamentObj.title})`,
    };
    const enq = await enqueueEmails([
      {
        idempotencyKey: `${eventType}:${id}:${Date.now()}:${captain.email_private.toLowerCase()}`,
        eventType,
        recipientEmail: captain.email_private,
        recipientName: captain.display_name ?? "Captain",
        recipientPlayerId: captain.id ?? null,
        tournamentId: String(before.tournament_id),
        subject: subjectMap[status] ?? `Registration update — ${tournamentObj.title}`,
        payload: {
          team_name: String(before.team_name),
          tournament_title: tournamentObj.title,
          review_note: review_note || null,
        },
        createdByClerkId: actor.clerkUserId,
      },
    ]);
    if (enq.jobIds.length > 0 && isResendConfigured()) {
      after(async () => {
        await processEmailQueue({ jobIds: enq.jobIds, limit: 1 });
      });
    }
  }

  revalidateForResource("registrations");
  await logAdminAudit({
    actor,
    action: status === "disqualified" ? "registration_disqualify" : "registration_status",
    entityType: "registrations",
    entityId: id,
    beforeState: { status: before.status },
    afterState: { status, review_note: review_note || null },
    ipAddress: ip,
    userAgent: getUserAgent(request),
    summary: `Marked registration '${String(before.team_name)}' as ${status}`,
  });

  return NextResponse.json({ data: afterData }, { status: 200, headers: { "Cache-Control": "no-store" } });
}
