import { NextResponse, type NextRequest } from "next/server";
import { Webhook } from "svix";
import { isSupabaseConfigured } from "@/lib/env";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

interface ResendWebhookEvent {
  type?: string;
  data?: {
    email_id?: string;
    bounce?: { message?: string };
  };
}

/**
 * Svix-verified Resend delivery/bounce webhook.
 * Automatically updates `email_jobs` status to 'bounced' or 'sent' on provider events.
 */
export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `webhook:resend:${ip}`, limit: 120, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const secret = process.env.RESEND_WEBHOOK_SIGNING_SECRET?.trim() ?? "";
  if (!secret) {
    return NextResponse.json(
      { error: "RESEND_WEBHOOK_SIGNING_SECRET not configured." },
      { status: 503 },
    );
  }

  const svixId = request.headers.get("svix-id");
  const svixTimestamp = request.headers.get("svix-timestamp");
  const svixSignature = request.headers.get("svix-signature");
  if (!svixId || !svixTimestamp || !svixSignature) {
    return NextResponse.json({ error: "Missing webhook signature headers." }, { status: 400 });
  }

  const rawBody = await request.text();
  let event: ResendWebhookEvent;
  try {
    const wh = new Webhook(secret);
    event = wh.verify(rawBody, {
      "svix-id": svixId,
      "svix-timestamp": svixTimestamp,
      "svix-signature": svixSignature,
    }) as unknown as ResendWebhookEvent;
  } catch {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 400 });
  }

  const providerId = event.data?.email_id;
  if (!providerId || !isSupabaseConfigured()) {
    return NextResponse.json({ ok: true }, { status: 200 });
  }

  const sb = getServiceSupabase();
  if (event.type === "email.bounced" || event.type === "email.complained") {
    await sb
      .from("email_jobs")
      .update({
        status: "bounced",
        bounced_at: new Date().toISOString(),
        last_error: event.data?.bounce?.message?.slice(0, 300) ?? event.type,
      })
      .eq("provider_message_id", providerId);
  } else if (event.type === "email.delivered") {
    await sb
      .from("email_jobs")
      .update({ status: "sent", sent_at: new Date().toISOString(), last_error: null })
      .eq("provider_message_id", providerId);
  }

  return NextResponse.json({ ok: true }, { status: 200 });
}
