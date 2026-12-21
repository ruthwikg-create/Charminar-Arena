import { NextResponse, type NextRequest } from "next/server";
import { getSessionActor } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
  verifyCsrfOrigin,
} from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";
import { deletionRequestSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:delete-req:${ip}`, limit: 5, windowSeconds: 3600 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const actor = await getSessionActor();
  if (!actor || !actor.playerId) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = deletionRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Confirmation is required." }, { status: 400 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Service unavailable." }, { status: 503 });
  }

  const sb = getServiceSupabase();
  const { error } = await sb.from("deletion_requests").insert({
    player_id: actor.playerId,
    clerk_user_id: actor.clerkUserId,
    reason: parsed.data.reason,
    status: "pending",
  });

  if (error) {
    return NextResponse.json({ error: "Could not submit deletion request." }, { status: 500 });
  }

  return NextResponse.json(
    {
      ok: true,
      message:
        "Deletion request submitted. Our admin team will erase your personal contact details and anonymize your account.",
    },
    { status: 201 },
  );
}
