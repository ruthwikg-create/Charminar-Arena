import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSessionActor } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
  verifyCsrfOrigin,
} from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const profileUpdateSchema = z.object({
  display_name: z.string().trim().min(2).max(60),
  handle: z
    .string()
    .trim()
    .min(3)
    .max(32)
    .regex(/^[a-z0-9_-]+$/, "Use lowercase letters, numbers, hyphens, or underscores."),
  bio: z.string().trim().max(320).default(""),
});

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:profile:get:${ip}`, limit: 60, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const actor = await getSessionActor();
  if (!actor || !actor.playerId) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  const sb = getServiceSupabase();
  const { data, error } = await sb
    .from("players")
    .select("id, handle, display_name, bio, avatar_url, primary_game_id")
    .eq("id", actor.playerId)
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json({ error: "Profile not found." }, { status: 404 });
  }
  return NextResponse.json({ data }, { status: 200, headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:profile:patch:${ip}`, limit: 20, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const actor = await getSessionActor();
  if (!actor || !actor.playerId) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = profileUpdateSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please check your profile details.", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  // Strictly whitelist editable non-privileged columns (never role!)
  const sb = getServiceSupabase();
  const { data, error } = await sb
    .from("players")
    .update({
      display_name: parsed.data.display_name,
      handle: parsed.data.handle,
      bio: parsed.data.bio,
    })
    .eq("id", actor.playerId)
    .select("id, handle, display_name, bio, avatar_url")
    .single();

  if (error) {
    return NextResponse.json(
      { error: error.code === "23505" ? "That handle is already taken." : "Update failed." },
      { status: error.code === "23505" ? 409 : 400 },
    );
  }

  return NextResponse.json({ data }, { status: 200, headers: { "Cache-Control": "no-store" } });
}
