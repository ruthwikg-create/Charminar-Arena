import { after, NextResponse, type NextRequest } from "next/server";
import { authorizeAdminApi, logAdminAudit } from "@/lib/auth";
import { formatDbError } from "@/lib/db-errors";
import { enqueueEmails, processEmailQueue } from "@/lib/email-queue";
import { isResendConfigured, isSupabaseConfigured } from "@/lib/env";
import {
  checkRateLimit,
  getClientIp,
  getUserAgent,
  rateLimitResponse,
  verifyCsrfOrigin,
} from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";
import { formatIST } from "@/lib/utils";
import { suspensionSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:suspend:${ip}`, limit: 30, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const authRes = await authorizeAdminApi({ area: "players", action: "suspend" });
  if (!authRes.ok) return authRes.response;
  const { actor } = authRes;

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = suspensionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const sb = getServiceSupabase();
  const { data: player } = await sb
    .from("players")
    .select("id, clerk_user_id, display_name, email_private, role")
    .eq("id", id)
    .maybeSingle();

  if (!player) return NextResponse.json({ error: "Player not found." }, { status: 404 });

  // Sub-admins may NEVER suspend an admin account
  if (actor.role === "sub_admin" && player.role === "admin") {
    return NextResponse.json(
      { error: "Sub-admins cannot suspend administrator accounts." },
      { status: 403 },
    );
  }

  const now = new Date();
  let endsAtIso: string | null = null;
  if (!parsed.data.is_permanent) {
    if (parsed.data.ends_at && !Number.isNaN(new Date(parsed.data.ends_at).getTime())) {
      endsAtIso = new Date(parsed.data.ends_at).toISOString();
    } else if (parsed.data.duration_hours) {
      endsAtIso = new Date(now.getTime() + parsed.data.duration_hours * 3600_000).toISOString();
    } else {
      return NextResponse.json(
        { error: "Provide duration_hours or ends_at for a temporary suspension, or select permanent ban." },
        { status: 400 },
      );
    }
    if (new Date(endsAtIso).getTime() <= now.getTime()) {
      return NextResponse.json(
        { error: "Suspension end time must be in the future." },
        { status: 400 },
      );
    }
  }

  const { error: updErr } = await sb
    .from("players")
    .update({
      is_suspended: true,
      is_permanent_ban: parsed.data.is_permanent,
      suspended_until: parsed.data.is_permanent ? null : endsAtIso,
      suspension_reason: parsed.data.reason,
      suspended_by: actor.clerkUserId,
      suspended_at: now.toISOString(),
    })
    .eq("id", id);

  if (updErr) {
    const fmt = formatDbError(updErr, "players");
    return NextResponse.json({ error: fmt.message, code: fmt.code }, { status: fmt.status });
  }

  await sb.from("player_suspensions").insert({
    player_id: id,
    reason: parsed.data.reason,
    is_permanent: parsed.data.is_permanent,
    starts_at: now.toISOString(),
    ends_at: endsAtIso,
    created_by_clerk_id: actor.clerkUserId,
  });

  if (parsed.data.send_email && typeof player.email_private === "string" && player.email_private.trim()) {
    const email = player.email_private.trim().toLowerCase();
    const enq = await enqueueEmails([
      {
        idempotencyKey: `suspension:${id}:${now.getTime()}:${email}`,
        eventType: "suspension_notice",
        recipientEmail: email,
        recipientName: String(player.display_name ?? "Player"),
        recipientPlayerId: id,
        subject: parsed.data.is_permanent
          ? "Account permanently banned — Charminar Arena"
          : "Account temporarily suspended — Charminar Arena",
        payload: {
          reason: parsed.data.reason,
          is_permanent: parsed.data.is_permanent,
          until_ist: endsAtIso ? formatIST(endsAtIso) : null,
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

  await logAdminAudit({
    actor,
    action: parsed.data.is_permanent ? "player_permanent_ban" : "player_suspend",
    entityType: "players",
    entityId: id,
    afterState: {
      is_permanent: parsed.data.is_permanent,
      suspended_until: endsAtIso,
      reason: parsed.data.reason,
    },
    ipAddress: ip,
    userAgent: getUserAgent(request),
    summary: `${parsed.data.is_permanent ? "Permanently banned" : "Suspended"} ${String(player.display_name)} — ${parsed.data.reason}`,
    sensitive: parsed.data.is_permanent,
  });

  return NextResponse.json(
    {
      ok: true,
      player_id: id,
      is_permanent_ban: parsed.data.is_permanent,
      suspended_until: endsAtIso,
    },
    { status: 200 },
  );
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:unsuspend:${ip}`, limit: 30, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const authRes = await authorizeAdminApi({ area: "players", action: "suspend" });
  if (!authRes.ok) return authRes.response;
  const { actor } = authRes;

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  const sb = getServiceSupabase();
  const { data: player, error } = await sb
    .from("players")
    .update({
      is_suspended: false,
      is_permanent_ban: false,
      suspended_until: null,
      suspension_reason: null,
    })
    .eq("id", id)
    .select("id, display_name")
    .single();

  if (error || !player) {
    const fmt = formatDbError(error, "players");
    return NextResponse.json({ error: fmt.message }, { status: error ? fmt.status : 404 });
  }

  await sb
    .from("player_suspensions")
    .update({
      lifted_at: new Date().toISOString(),
      lifted_by_clerk_id: actor.clerkUserId,
      lift_reason: "Lifted by admin.",
    })
    .eq("player_id", id)
    .is("lifted_at", null);

  await logAdminAudit({
    actor,
    action: "player_unsuspend",
    entityType: "players",
    entityId: id,
    ipAddress: ip,
    userAgent: getUserAgent(request),
    summary: `Lifted suspension for ${String(player.display_name)}`,
  });

  return NextResponse.json({ ok: true, player_id: id }, { status: 200 });
}
