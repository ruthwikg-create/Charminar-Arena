"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import type { SponsorAd } from "@/lib/types";

function isStrictHttps(url: string): boolean {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

function sendTrack(adId: string, type: "impression" | "click"): void {
  const endpoint = `/api/ads/${encodeURIComponent(adId)}/track`;
  const payload = JSON.stringify({ type });
  try {
    if (type === "click" && typeof navigator !== "undefined" && navigator.sendBeacon) {
      navigator.sendBeacon(endpoint, new Blob([payload], { type: "application/json" }));
      return;
    }
    void fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    });
  } catch {
    // Non-blocking metrics
  }
}

export function SponsorAdBar({
  marquee,
  banners,
}: {
  marquee: SponsorAd[];
  banners: SponsorAd[];
}) {
  const safeMarquee = marquee.filter((a) => isStrictHttps(a.link_url));
  const safeBanners = banners.filter((a) => isStrictHttps(a.link_url));
  const [bannerIdx, setBannerIdx] = useState(0);
  const [pausedTouch, setPausedTouch] = useState(false);
  const seenRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (safeBanners.length <= 1 || pausedTouch) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => {
      if (document.hidden) return;
      setBannerIdx((i) => (i + 1) % safeBanners.length);
    }, 6500);
    return () => clearInterval(id);
  }, [safeBanners.length, pausedTouch]);

  useEffect(() => {
    for (const ad of safeMarquee) {
      if (!seenRef.current.has(ad.id)) {
        seenRef.current.add(ad.id);
        sendTrack(ad.id, "impression");
      }
    }
    const activeBanner = safeBanners[bannerIdx % Math.max(1, safeBanners.length)];
    if (activeBanner && !seenRef.current.has(activeBanner.id)) {
      seenRef.current.add(activeBanner.id);
      sendTrack(activeBanner.id, "impression");
    }
  }, [safeMarquee, safeBanners, bannerIdx]);

  if (safeMarquee.length === 0 && safeBanners.length === 0) return null;

  const activeBanner =
    safeBanners.length > 0 ? safeBanners[bannerIdx % safeBanners.length] : null;

  return (
    <div
      className="w-full bg-surface-ad text-fg-on-ad border-b border-line-stage"
      aria-label="Sponsored announcements"
    >
      {safeMarquee.length > 0 ? (
        <div
          className={`arena-ticker-wrap h-8 overflow-hidden flex items-center ${
            pausedTouch ? "arena-ticker-paused" : ""
          }`}
          onTouchStart={() => setPausedTouch(true)}
          onTouchEnd={() => setPausedTouch(false)}
          onTouchCancel={() => setPausedTouch(false)}
        >
          <div className="arena-ticker-track items-center">
            {[...safeMarquee, ...safeMarquee].map((ad, idx) => (
              <a
                key={`${ad.id}-${idx}`}
                href={ad.link_url}
                target="_blank"
                rel="noopener noreferrer sponsored"
                onClick={() => sendTrack(ad.id, "click")}
                className="inline-flex items-center gap-2.5 px-5 h-8 text-[11px] whitespace-nowrap hover:text-brand transition-colors focus-visible:outline-offset-[-2px]"
              >
                <span className="rounded-sm border border-brand/70 bg-brand/15 px-1.5 py-[1px] font-display text-[9px] font-bold uppercase tracking-[0.14em] text-brand">
                  {ad.label}
                </span>
                {ad.image_url && isStrictHttps(ad.image_url) ? (
                  <img
                    src={ad.image_url}
                    alt=""
                    loading="lazy"
                    className="h-4 w-auto max-w-[64px] object-contain"
                  />
                ) : null}
                <span className="font-semibold text-fg-on-ad">{ad.title}</span>
                {ad.copy_text ? (
                  <span className="text-fg-on-stage-muted hidden sm:inline">{ad.copy_text}</span>
                ) : null}
                <span className="inline-flex items-center gap-0.5 font-display font-bold uppercase tracking-[0.1em] text-brand">
                  {ad.cta_text || "Visit"}
                  <ArrowUpRight className="h-3 w-3" />
                </span>
              </a>
            ))}
          </div>
        </div>
      ) : null}

      {activeBanner ? (
        <a
          href={activeBanner.link_url}
          target="_blank"
          rel="noopener noreferrer sponsored"
          onClick={() => sendTrack(activeBanner.id, "click")}
          className="flex h-10 sm:h-11 w-full items-center justify-center gap-3 overflow-hidden border-t border-line-stage bg-surface-stage-card px-4 hover:opacity-95 transition-opacity"
        >
          <span className="shrink-0 rounded-sm bg-brand px-1.5 py-0.5 font-display text-[9px] font-bold uppercase tracking-[0.14em] text-brand-ink">
            {activeBanner.label}
          </span>
          {activeBanner.image_url &&
          (activeBanner.image_url.startsWith("/") || isStrictHttps(activeBanner.image_url)) ? (
            <img
              src={activeBanner.image_url}
              alt={activeBanner.title}
              className="h-7 sm:h-8 w-auto max-w-[260px] object-contain shrink-0"
            />
          ) : null}
          <span className="text-xs font-semibold text-fg-on-stage truncate">{activeBanner.title}</span>
          {activeBanner.copy_text ? (
            <span className="hidden md:inline text-xs text-fg-on-stage-muted truncate">
              {activeBanner.copy_text}
            </span>
          ) : null}
          <span className="shrink-0 inline-flex items-center gap-0.5 font-display text-[11px] font-bold uppercase tracking-[0.1em] text-brand">
            {activeBanner.cta_text || "Visit"}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </span>
        </a>
      ) : null}
    </div>
  );
}
