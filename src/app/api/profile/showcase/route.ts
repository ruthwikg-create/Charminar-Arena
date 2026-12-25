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
import { revalidateForResource } from "@/lib/revalidate";
import { getServiceSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

/**
 * Player-owned showcase controls. A player may ONLY show/hide the trophies and
 * badges they were already awarded, and reorder them. Awarding/revoking is
 * strictly an admin action and is not reachable from here.
 */
const showcaseSchema = z.object({
  trophies: z
    .array(
      z.object({
        id: z.string().uuid(),
        hidden_by_player: z.boolean().optional(),
        player_sort: z.coerce.number().int().min(0).max(9999).optional(),
      }),
    )
    .max(50)
    .optional(),
  badges: z
    .array(
      z.object({
        id: z.string().uuid(),
        is_visible: z.boolean().optional(),
        sort_order: z.coerce.number().int().min(0).max(9999).optional(),
      }),
    )
    .max(50)
    .optional(),
});

export async function PATCH(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:profile:showcase:${ip}`, limit: 60, windowSeconds: 60 });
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

  const parsed = showcaseSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid showcase update." }, { status: 400 });
  }

  const sb = getServiceSupabase();
  const playerId = actor.playerId;

  // --- Trophies: only rows this player actually owns may be updated ---
  const trophies = parsed.data.trophies ?? [];
  if (trophies.length > 0) {
    const ids = trophies.map((t) => t.id);
    const { data: owned } = await sb
      .from("trophies")
      .select("id")
      .eq("player_id", playerId)
      .in("id", ids)
      .is("deleted_at", null);
    const ownedIds = new Set(((owned ?? []) as Array<{ id: string }>).map((r) => r.id));
    for (const t of trophies) {
      if (!ownedIds.has(t.id)) continue;
      const patch: Record<string, unknown> = {};
      if (typeof t.hidden_by_player === "boolean") patch.hidden_by_player = t.hidden_by_player;
      if (typeof t.player_sort === "number") patch.player_sort = t.player_sort;
      if (Object.keys(patch).length === 0) continue;
      await sb.from("trophies").update(patch).eq("id", t.id).eq("player_id", playerId);
    }
  }

  // --- Badges: only grants this player received may be toggled/reordered ---
  const badges = parsed.data.badges ?? [];
  if (badges.length > 0) {
    const ids = badges.map((b) => b.id);
    const { data: owned } = await sb
      .from("player_badges")
      .select("id")
      .eq("player_id", playerId)
      .in("id", ids)
      .is("deleted_at", null);
    const ownedIds = new Set(((owned ?? []) as Array<{ id: string }>).map((r) => r.id));
    for (const b of badges) {
      if (!ownedIds.has(b.id)) continue;
      const patch: Record<string, unknown> = {};
      if (typeof b.is_visible === "boolean") patch.is_visible = b.is_visible;
      if (typeof b.sort_order === "number") patch.sort_order = b.sort_order;
      if (Object.keys(patch).length === 0) continue;
      await sb.from("player_badges").update(patch).eq("id", b.id).eq("player_id", playerId);
    }
  }

  revalidateForResource("players");
  return NextResponse.json({ ok: true }, { status: 200, headers: { "Cache-Control": "no-store" } });
}
