import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { getServiceSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

/**
 * Ultra-lightweight public version stamp so open browser tabs on any device
 * automatically refresh in real time after an Admin saves changes permanently.
 * Exposes ONLY non-sensitive timestamp string.
 */
export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { v: "sample" },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const sb = getServiceSupabase();
    const tables = [
      "page_content",
      "tournaments",
      "matches",
      "scores",
      "registrations",
      "season_standings",
      "news",
      "games",
      "teams",
      "players",
      "home_banners",
      "home_sections",
      "media_videos",
      "social_links",
      "social_posts",
      "partners",
      "sponsor_ads",
      "site_navigation",
      "legal_pages",
      "gallery",
      "trophies",
      "badges",
      "player_badges",
      "seasons",
      "points_rules",
    ];
    const stamps = await Promise.all(
      tables.map(async (t) => {
        const { data, error } = await sb
          .from(t)
          .select("updated_at")
          .order("updated_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (error || !data || typeof data.updated_at !== "string") return "";
        return data.updated_at;
      }),
    );

    return NextResponse.json(
      { v: stamps.filter(Boolean).join("|") || "init" },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { v: "err" },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }
}
