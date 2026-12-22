import crypto from "crypto";
import { after, NextResponse, type NextRequest } from "next/server";
import { authorizeAdminApi, logAdminAudit } from "@/lib/auth";
import {
  collectTournamentRecipients,
  enqueueEmails,
  processEmailQueue,
} from "@/lib/email-queue";
import { isResendConfigured, isSupabaseConfigured } from "@/lib/env";
import {
  checkRateLimit,
  getClientIp,
  getUserAgent,
  rateLimitResponse,
  verifyCsrfOrigin,
} from "@/lib/security";
import { announcementEmailSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:announce:${ip}`, limit: 10, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = announcementEmailSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const authRes = await authorizeAdminApi({
    area: "emails",
    action: "send_emails",
    tournamentId: parsed.data.tournament_id,
  });
  if (!authRes.ok) return authRes.response;
  const { actor } = authRes;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  const { tournamentTitle, recipients } = await collectTournamentRecipients({
    tournamentId: parsed.data.tournament_id,
    recipientScope: parsed.data.recipient_scope,
  });

  if (recipients.length === 0) {
    return NextResponse.json(
      { error: "No eligible players with email addresses found for this tournament." },
      { status: 400 },
    );
  }

  const batchId = crypto.randomUUID().slice(0, 8);
  const enq = await enqueueEmails(
    recipients.map((r) => ({
      idempotencyKey: `announcement:${parsed.data.tournament_id}:${batchId}:${r.email}`,
      eventType: "announcement",
      recipientEmail: r.email,
      recipientName: r.name,
      recipientPlayerId: r.playerId,
      tournamentId: parsed.data.tournament_id,
      subject: parsed.data.subject,
      payload: {
        tournament_title: tournamentTitle,
        message: parsed.data.message,
      },
      createdByClerkId: actor.clerkUserId,
    })),
  );

  if (enq.jobIds.length > 0 && isResendConfigured()) {
    after(async () => {
      await processEmailQueue({ jobIds: enq.jobIds, limit: 50 });
    });
  }

  await logAdminAudit({
    actor,
    action: "announcement_email",
    entityType: "tournaments",
    entityId: parsed.data.tournament_id,
    afterState: {
      subject: parsed.data.subject,
      scope: parsed.data.recipient_scope,
      queued: enq.queued,
    },
    ipAddress: ip,
    userAgent: getUserAgent(request),
    summary: `Queued announcement email to ${enq.queued} player(s) in ${tournamentTitle}`,
  });

  return NextResponse.json(
    {
      ok: true,
      recipients: recipients.length,
      queued: enq.queued,
      resendConfigured: isResendConfigured(),
    },
    { status: 202 },
  );
}
