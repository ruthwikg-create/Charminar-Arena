import { NextResponse, type NextRequest } from "next/server";
import { getSessionActor } from "@/lib/auth";
import { sendRegistrationReceivedEmail } from "@/lib/email";
import { isSupabaseConfigured } from "@/lib/env";
import { getSiteSettings } from "@/lib/site-settings";
import {
  checkRateLimit,
  getClientIp,
  getCorsHeaders,
  rateLimitResponse,
  verifyCsrfOrigin,
} from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";
import { registrationSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request) });
}

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:regs:get:${ip}`, limit: 60, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const actor = await getSessionActor();
  if (!actor) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!isSupabaseConfigured() || !actor.playerId) {
    return NextResponse.json({ data: [], configured: isSupabaseConfigured() }, { status: 200 });
  }

  try {
    const sb = getServiceSupabase();
    // Strictly return registrations owned by the signed-in player
    const { data: ownRegIds } = await sb
      .from("registration_players")
      .select("registration_id")
      .eq("player_id", actor.playerId);

    const ids = [...new Set((ownRegIds ?? []).map((r) => r.registration_id as string))];
    let query = sb
      .from("registrations")
      .select(
        "id, tournament_id, team_id, team_name, captain_player_id, captain_ign, captain_in_game_id, status, is_minor_declared, guardian_consent, accepted_rules_at, review_note, created_at, tournament:tournaments(id, slug, title, mode, status, starts_at, venue_area, game:games(slug, short_name, accent_color)), players:registration_players(id, in_game_name, in_game_id, is_captain, is_active)",
      )
      .order("created_at", { ascending: false });

    if (ids.length > 0) {
      query = query.or(`captain_player_id.eq.${actor.playerId},id.in.(${ids.join(",")})`);
    } else {
      query = query.eq("captain_player_id", actor.playerId);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: "Failed to load registrations." }, { status: 500 });
    }
    return NextResponse.json(
      { data: data ?? [] },
      { status: 200, headers: { ...getCorsHeaders(request), "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ error: "Unable to load registrations." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:regs:post:${ip}`, limit: 12, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const actor = await getSessionActor();
  if (!actor) {
    return NextResponse.json({ error: "Please sign in to register." }, { status: 401 });
  }
  if (actor.suspended) {
    return NextResponse.json(
      {
        error: `Your account is currently suspended and cannot register for tournaments.${actor.suspensionReason ? ` Reason: ${actor.suspensionReason}` : ""}`,
      },
      { status: 403 },
    );
  }
  const settings = await getSiteSettings();
  if (!settings.features.registration) {
    return NextResponse.json(
      { error: "Registrations are currently turned off by the arena admins." },
      { status: 403 },
    );
  }
  if (!isSupabaseConfigured() || !actor.playerId) {
    return NextResponse.json(
      { error: "Database registration is unavailable until Supabase keys are configured." },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = registrationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const sb = getServiceSupabase();

  // Save private captain phone on player record (never exposed publicly)
  await sb
    .from("players")
    .update({
      phone_private: input.captain_phone,
      is_minor: input.is_minor_declared,
      guardian_consent: input.guardian_consent,
      guardian_name: input.is_minor_declared ? input.guardian_name : null,
    })
    .eq("id", actor.playerId);

  const { data: rpcResult, error: rpcError } = await sb.rpc("register_team_atomic", {
    p_tournament_id: input.tournament_id,
    p_team_name: input.team_name,
    p_captain_player_id: actor.playerId,
    p_captain_ign: input.captain_ign,
    p_captain_in_game_id: input.captain_in_game_id,
    p_captain_phone: input.captain_phone,
    p_is_minor: input.is_minor_declared,
    p_guardian_consent: input.guardian_consent,
    p_guardian_name: input.is_minor_declared ? input.guardian_name : "",
    p_members: input.members,
    p_team_id: null,
  });

  if (rpcError) {
    const msg = rpcError.message ?? "";
    if (msg.includes("SLOTS_FULL")) {
      return NextResponse.json({ error: "All tournament slots are filled." }, { status: 409 });
    }
    if (msg.includes("REGISTRATION_CLOSED") || msg.includes("REGISTRATION_DEADLINE_PASSED")) {
      return NextResponse.json({ error: "Registration is closed for this tournament." }, { status: 409 });
    }
    if (msg.includes("REGISTRATION_NOT_OPEN_YET")) {
      return NextResponse.json({ error: "Registration has not opened yet." }, { status: 409 });
    }
    if (msg.includes("uq_reg_player_active_per_tournament") || msg.includes("uq_reg_ign_active_per_tournament") || rpcError.code === "23505") {
      return NextResponse.json(
        { error: "A player or in-game ID in this lineup is already registered in this tournament." },
        { status: 409 },
      );
    }
    if (msg.includes("MEMBER_COUNT_MISMATCH") || msg.includes("TOO_MANY_MEMBERS")) {
      return NextResponse.json(
        { error: "Team roster size does not match this tournament mode." },
        { status: 400 },
      );
    }
    if (msg.includes("GUARDIAN_CONSENT_REQUIRED")) {
      return NextResponse.json(
        { error: "Parent or guardian consent is required for players under 18." },
        { status: 400 },
      );
    }
    return NextResponse.json({ error: "Could not complete registration." }, { status: 400 });
  }

  // Send confirmation email asynchronously (non-blocking failure)
  if (actor.email) {
    const { data: tRow } = await sb
      .from("tournaments")
      .select("title")
      .eq("id", input.tournament_id)
      .maybeSingle();
    if (tRow?.title) {
      void sendRegistrationReceivedEmail({
        to: actor.email,
        teamName: input.team_name,
        tournamentTitle: tRow.title as string,
        status: "pending",
      });
    }
  }

  return NextResponse.json(
    { data: rpcResult },
    { status: 201, headers: { ...getCorsHeaders(request), "Cache-Control": "no-store" } },
  );
}
