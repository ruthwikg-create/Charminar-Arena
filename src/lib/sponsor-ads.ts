import { isSupabaseConfigured } from "@/lib/env";
import { getServiceSupabase } from "@/lib/supabase";
import type { SponsorAd } from "@/lib/types";

export function isStrictlyHttpsUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function isAdWithinSchedule(ad: Pick<SponsorAd, "is_active" | "deleted_at" | "starts_at" | "ends_at">, nowMs = Date.now()): boolean {
  if (!ad.is_active) return false;
  if (ad.deleted_at) return false;
  if (ad.starts_at) {
    const start = new Date(ad.starts_at).getTime();
    if (!Number.isNaN(start) && start > nowMs) return false;
  }
  if (ad.ends_at) {
    const end = new Date(ad.ends_at).getTime();
    if (!Number.isNaN(end) && end < nowMs) return false;
  }
  return true;
}

/**
 * Loads active, scheduled, non-deleted self-managed sponsor ads.
 * Returns empty arrays safely if migration 0006 is not applied yet
 * so visitors never see fake placeholder ads or database errors.
 */
export async function getActiveSponsorAds(): Promise<{
  marquee: SponsorAd[];
  banners: SponsorAd[];
}> {
  if (!isSupabaseConfigured()) {
    return { marquee: [], banners: [] };
  }

  try {
    const sb = getServiceSupabase();
    const { data, error } = await sb
      .from("sponsor_ads")
      .select(
        "id, title, label, copy_text, link_url, image_url, cta_text, placement, starts_at, ends_at, is_active, sort_order, impressions, clicks, deleted_at",
      )
      .eq("is_active", true)
      .is("deleted_at", null)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });

    if (error || !data) {
      return { marquee: [], banners: [] };
    }

    const nowMs = Date.now();
    const active = (data as SponsorAd[]).filter(
      (ad) => isAdWithinSchedule(ad, nowMs) && isStrictlyHttpsUrl(ad.link_url),
    );

    return {
      marquee: active.filter((a) => a.placement === "marquee"),
      banners: active.filter((a) => a.placement === "banner"),
    };
  } catch {
    return { marquee: [], banners: [] };
  }
}
