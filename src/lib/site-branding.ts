import { isSupabaseConfigured } from "@/lib/env";
import { getServiceSupabase } from "@/lib/supabase";
import {
  DEFAULT_SITE_BRANDING,
  SITE_BRANDING_PAGE_KEY,
  mergeSiteBranding,
  type GameTileConfig,
  type RoadmapStageConfig,
  type SiteBranding,
} from "@/lib/site-branding-shared";

export {
  DEFAULT_SITE_BRANDING,
  SITE_BRANDING_PAGE_KEY,
  mergeSiteBranding,
  type GameTileConfig,
  type RoadmapStageConfig,
  type SiteBranding,
};

/**
 * Loads permanent branding, copy, images, hero, roadmap, game tiles, cookie & footer text
 * from `page_content` (`page_key = "site-branding"`). Zero new DB migrations required.
 */
export async function getSiteBranding(): Promise<SiteBranding> {
  if (!isSupabaseConfigured()) {
    return mergeSiteBranding(null);
  }
  try {
    const sb = getServiceSupabase();
    const { data, error } = await sb
      .from("page_content")
      .select("body")
      .eq("page_key", SITE_BRANDING_PAGE_KEY)
      .maybeSingle();
    if (error || !data) {
      return mergeSiteBranding(null);
    }
    const body = (data.body ?? {}) as { branding?: unknown };
    return mergeSiteBranding(body.branding ?? body);
  } catch {
    return mergeSiteBranding(null);
  }
}
