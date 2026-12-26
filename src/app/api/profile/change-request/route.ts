import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSessionActor } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { CHANGE_REQUEST_FIELDS } from "@/lib/player-meta";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
  verifyCsrfOrigin,
} from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const ALLOWED_FIELDS = CHANGE_REQUEST_FIELDS.map((f) => f.value) as [
  string,
  ...string[],
];

const changeRequestSchema = z.object({
  field: z.enum(ALLOWED_FIELDS),
  requested_value: z.string().trim().min(2, "Enter the new value you are requesting.").max(120),
  reason: z.string().trim().min(3, "Add a short reason for admin review.").max(500),
});

export const CHANGE_REQUEST_PREFIX = "[Change Request]";

/**
 * Allows a signed-in player to submit an important profile change request
 * (e.g. name change after their 1 free edit, @handle, In-Game ID, stats, etc.)
 * for Admin review and approval.
 */
export async function POST(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({
    key: `api:profile:change-req:${ip}`,
    limit: 6,
    windowSeconds: 600,
  });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const actor = await getSessionActor();
  if (!actor || !actor.playerId) {
    return NextResponse.json({ error: "Please sign in to submit a change request." }, { status: 401 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = changeRequestSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please fill in the new value and a short reason.", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const sb = getServiceSupabase();
  const { data: player } = await sb
    .from("players")
    .select("id, display_name, handle, in_game_name, in_game_id, primary_game_id, email_private")
    .eq("id", actor.playerId)
    .maybeSingle();

  if (!player) {
    return NextResponse.json({ error: "Player profile not found." }, { status: 404 });
  }

  // Derive current value strictly from DB row (never trust client input).
  let currentValue = "";
  if (parsed.data.field === "display_name") currentValue = String(player.display_name ?? "");
  else if (parsed.data.field === "handle") currentValue = String(player.handle ?? "");
  else if (parsed.data.field === "in_game_id") currentValue = String(player.in_game_id ?? "");
  else if (parsed.data.field === "in_game_name") currentValue = String(player.in_game_name ?? "");
  else if (parsed.data.field === "primary_game_id") currentValue = String(player.primary_game_id ?? "");

  const fieldMeta = CHANGE_REQUEST_FIELDS.find((f) => f.value === parsed.data.field);
  const subject = `${CHANGE_REQUEST_PREFIX} ${fieldMeta?.label ?? parsed.data.field}`;
  const structuredMessage = JSON.stringify({
    version: 1,
    player_id: player.id,
    display_name: player.display_name,
    handle: player.handle,
    field: parsed.data.field,
    field_label: fieldMeta?.label ?? parsed.data.field,
    current_value: currentValue,
    requested_value: parsed.data.requested_value,
    reason: parsed.data.reason,
  });

  const safeEmail =
    (typeof player.email_private === "string" && player.email_private.trim()) ||
    actor.email ||
    "player-request@charminararena.local";

  const { data: inserted, error } = await sb
    .from("contact_messages")
    .insert({
      name: String(player.display_name ?? "Player"),
      email: safeEmail,
      phone: null,
      subject,
      message: structuredMessage,
      status: "new",
    })
    .select("id, status, created_at")
    .single();

  if (error || !inserted) {
    return NextResponse.json(
      { error: "Could not submit your change request right now. Please try again." },
      { status: 500 },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      id: inserted.id,
      message: "Change request sent to Admin for review.",
    },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
}
