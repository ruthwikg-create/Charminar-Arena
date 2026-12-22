import { after, NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { authorizeAdminApi, logAdminAudit } from "@/lib/auth";
import { formatDbError } from "@/lib/db-errors";
import { processEmailQueue } from "@/lib/email-queue";
import { isResendConfigured, isSupabaseConfigured } from "@/lib/env";
import {
  checkRateLimit,
  getClientIp,
  getUserAgent,
  rateLimitResponse,
  verifyCsrfOrigin,
} from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const emailActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("resend"), job_id: z.string().uuid() }),
  z.object({ action: z.literal("retry_failed") }),
  z.object({ action: z.literal("process_queue") }),
]);

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:emails:get:${ip}`, limit: 90, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const authRes = await authorizeAdminApi({ area: "emails", action: "view" });
  if (!authRes.ok) return authRes.response;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ data: [], configured: false }, { status: 200 });
  }

  const sp = request.nextUrl.searchParams;
  const status = sp.get("status")?.trim();
  const tournamentId = sp.get("tournament_id")?.trim();

  const sb = getServiceSupabase();
  let query = sb
    .from("email_jobs")
    .select(
      "id, event_type, recipient_email, recipient_name, tournament_id, match_id, subject, status, attempts, max_attempts, next_attempt_at, last_error, sent_at, bounced_at, created_at, updated_at",
    )
    .order("created_at", { ascending: false })
    .limit(200);

  if (
    status &&
    ["queued", "sending", "sent", "failed", "bounced", "cancelled"].includes(status)
  ) {
    query = query.eq("status", status);
  }
  if (tournamentId && /^[0-9a-f-]{36}$/i.test(tournamentId)) {
    query = query.eq("tournament_id", tournamentId);
  }
  if (
    authRes.config?.allowed_tournament_ids &&
    authRes.config.allowed_tournament_ids.length > 0
  ) {
    query = query.in("tournament_id", authRes.config.allowed_tournament_ids);
  }

  const { data, error } = await query;
  if (error) {
    const fmt = formatDbError(error, "email_jobs");
    return NextResponse.json({ error: fmt.message, code: fmt.code }, { status: fmt.status });
  }

  return NextResponse.json(
    { data: data ?? [], resendConfigured: isResendConfigured() },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:emails:post:${ip}`, limit: 30, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const authRes = await authorizeAdminApi({ area: "emails", action: "send_emails" });
  if (!authRes.ok) return authRes.response;
  const { actor } = authRes;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = emailActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid email action payload." }, { status: 400 });
  }

  const sb = getServiceSupabase();

  if (parsed.data.action === "resend") {
    const { data: job } = await sb
      .from("email_jobs")
      .select("id, event_type, tournament_id, status")
      .eq("id", parsed.data.job_id)
      .maybeSingle();
    if (!job) return NextResponse.json({ error: "Email job not found." }, { status: 404 });

    const { error } = await sb
      .from("email_jobs")
      .update({
        status: "queued",
        attempts: 0,
        next_attempt_at: new Date().toISOString(),
        last_error: null,
      })
      .eq("id", parsed.data.job_id);
    if (error) {
      const fmt = formatDbError(error, "email_jobs");
      return NextResponse.json({ error: fmt.message }, { status: fmt.status });
    }

    const result = await processEmailQueue({ jobIds: [parsed.data.job_id], limit: 1 });
    await logAdminAudit({
      actor,
      action: "email_resend",
      entityType: "email_jobs",
      entityId: parsed.data.job_id,
      afterState: { sent: result.sent, failed: result.failed },
      ipAddress: ip,
      userAgent: getUserAgent(request),
      summary: `Resent email job (${String(job.event_type)})`,
    });

    return NextResponse.json({ ok: true, result }, { status: 200 });
  }

  if (parsed.data.action === "retry_failed") {
    const { data: updated, error } = await sb
      .from("email_jobs")
      .update({
        status: "queued",
        attempts: 0,
        next_attempt_at: new Date().toISOString(),
        last_error: null,
      })
      .eq("status", "failed")
      .select("id");

    if (error) {
      const fmt = formatDbError(error, "email_jobs");
      return NextResponse.json({ error: fmt.message }, { status: fmt.status });
    }

    const ids = (updated ?? []).map((r) => String(r.id));
    if (ids.length > 0 && isResendConfigured()) {
      after(async () => {
        await processEmailQueue({ jobIds: ids, limit: 50 });
      });
    }

    await logAdminAudit({
      actor,
      action: "email_retry_failed",
      entityType: "email_jobs",
      afterState: { count: ids.length },
      ipAddress: ip,
      userAgent: getUserAgent(request),
      summary: `Queued ${ids.length} failed email(s) for retry`,
    });

    return NextResponse.json({ ok: true, queued: ids.length }, { status: 200 });
  }

  const result = await processEmailQueue({ limit: 30 });
  return NextResponse.json({ ok: true, result }, { status: 200 });
}
