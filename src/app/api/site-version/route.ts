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
    // Every admin-editable table with an `updated_at` column, so any saved change
    // (content, CMS, competition) propagates cross-device within one poll interval.
    const tables = [
      "page_content",
      "tournaments",
      "news",
      "games",
      "home_banners",
      "home_sections",
      "seasons",
      "partners",
      "sponsor_ads",
      "season_standings",
      "media_videos",
      "social_links",
      "social_posts",
      "site_navigation",
      "legal_pages",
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
