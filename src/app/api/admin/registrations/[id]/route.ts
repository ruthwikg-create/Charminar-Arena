import { NextResponse, type NextRequest } from "next/server";
import { logAdminAudit, requireAdminActor } from "@/lib/auth";
import { sendRegistrationApprovedEmail } from "@/lib/email";
import { isSupabaseConfigured } from "@/lib/env";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
  verifyCsrfOrigin,
} from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";
import { registrationStatusSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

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

  const actor = await requireAdminActor();
  if (!actor) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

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
  const parsed = registrationStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid status payload." }, { status: 400 });
  }

  const sb = getServiceSupabase();
  const { data: before } = await sb
    .from("registrations")
    .select(
      "id, status, team_name, tournament_id, captain:players(email_private), tournament:tournaments(title)",
    )
    .eq("id", id)
    .maybeSingle();

  if (!before) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const { data: after, error } = await sb
    .from("registrations")
    .update({ status: parsed.data.status, review_note: parsed.data.review_note || null })
    .eq("id", id)
    .select("id, status, team_name, review_note")
    .single();

  if (error) {
    return NextResponse.json(
      { error: error.message.includes("SLOTS_FULL") ? "Tournament slots are full." : "Update failed." },
      { status: error.message.includes("SLOTS_FULL") ? 409 : 400 },
    );
  }

  if (before.status !== "approved" && parsed.data.status === "approved") {
    const captain = (before as unknown as { captain?: { email_private?: string | null } }).captain;
    const tournament = (before as unknown as { tournament?: { title?: string } }).tournament;
    if (captain?.email_private && tournament?.title) {
      void sendRegistrationApprovedEmail({
        to: captain.email_private,
        teamName: before.team_name as string,
        tournamentTitle: tournament.title,
      });
    }
  }

  await logAdminAudit({
    actor,
    action: "registration_status",
    entityType: "registrations",
    entityId: id,
    beforeState: { status: before.status },
    afterState: { status: parsed.data.status },
  });

  return NextResponse.json({ data: after }, { status: 200, headers: { "Cache-Control": "no-store" } });
}
