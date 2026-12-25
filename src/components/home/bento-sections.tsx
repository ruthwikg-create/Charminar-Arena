"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Play } from "lucide-react";
import type { MediaVideo, PartnerItem } from "@/lib/types";
import { isSafeExternalUrl } from "@/lib/utils";
import { buildYouTubeThumbUrl } from "@/lib/youtube";

/** Continuous scrolling marquee strip for Partner Teams & Sponsors (pauses on hover/touch). */
export function PartnersMarquee({ partners }: { partners: PartnerItem[] }) {
  const [pausedTouch, setPausedTouch] = useState(false);
  if (partners.length === 0) return null;

  const track = partners.length < 6 ? [...partners, ...partners, ...partners] : [...partners, ...partners];

  return (
    <div
      className={`arena-ticker-wrap w-full overflow-hidden py-2 ${
        pausedTouch ? "arena-ticker-paused" : ""
      }`}
      onTouchStart={() => setPausedTouch(true)}
      onTouchEnd={() => setPausedTouch(false)}
      onTouchCancel={() => setPausedTouch(false)}
      aria-label="Partners and sponsors marquee"
    >
      <div className="arena-ticker-track gap-4 pr-4">
        {track.map((item, idx) => {
          const href = isSafeExternalUrl(item.link_url) ? item.link_url! : "/teams";
          const isExt = href.startsWith("https://") || href.startsWith("http://");
          const card = (
            <div className="flex w-60 items-center gap-3.5 rounded-[4px] border border-line bg-surface-card px-4 py-3.5 transition-colors hover:border-crimson hover:shadow-md">
              {item.logo_url && isSafeExternalUrl(item.logo_url) ? (
                <img
                  src={item.logo_url}
                  alt={item.name}
                  loading="lazy"
                  width={44}
                  height={44}
                  className="h-11 w-11 shrink-0 rounded-[3px] object-contain"
                />
              ) : (
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[3px] bg-surface-stage font-condensed text-xs font-extrabold text-fg-on-stage">
                  {item.badge_text || item.name.slice(0, 3).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="font-condensed font-bold text-base uppercase text-fg truncate">
                  {item.name}
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-fg-muted">
                  {item.kind === "partner_team" ? "Partner Team" : "Sponsored"}
                </div>
              </div>
            </div>
          );
          if (isExt) {
            return (
              <a
                key={`${item.id}-${idx}`}
                href={href}
                target="_blank"
                rel={item.kind === "sponsor" ? "noopener noreferrer sponsored" : "noopener noreferrer"}
                className="shrink-0"
              >
                {card}
              </a>
            );
          }
          return (
            <Link key={`${item.id}-${idx}`} href={href} className="shrink-0">
              {card}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

/** Lightweight YouTube thumbnail marquee (zero iframe embeds on Home for fast LCP/TBT). */
export function VideosMarquee({ videos }: { videos: MediaVideo[] }) {
  const [pausedTouch, setPausedTouch] = useState(false);
  if (videos.length === 0) return null;

  const track = videos.length < 4 ? [...videos, ...videos, ...videos] : [...videos, ...videos];

  return (
    <div
      className={`arena-ticker-wrap w-full overflow-hidden py-2 ${
        pausedTouch ? "arena-ticker-paused" : ""
      }`}
      onTouchStart={() => setPausedTouch(true)}
      onTouchEnd={() => setPausedTouch(false)}
      onTouchCancel={() => setPausedTouch(false)}
      aria-label="Match highlights and videos marquee"
    >
      <div className="arena-ticker-track gap-4 pr-4">
        {track.map((v, idx) => (
          <Link
            key={`${v.id}-${idx}`}
            href={`/media?v=${encodeURIComponent(v.youtube_video_id)}`}
            className="group relative w-72 sm:w-80 shrink-0 overflow-hidden rounded-[10px] border border-line-stage bg-surface-stage hover:border-brand transition-colors"
          >
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-surface-ad">
              <img
                src={buildYouTubeThumbUrl(v.youtube_video_id)}
                alt={v.title}
                loading="lazy"
                width={320}
                height={180}
                className="h-full w-full object-cover opacity-90 transition-transform duration-300 group-hover:scale-105 group-hover:opacity-100"
              />
              <span className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/10 transition-colors">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand text-brand-ink shadow-lg transition-transform group-hover:scale-110">
                  <Play className="h-4 w-4 fill-current ml-0.5" />
                </span>
              </span>
              <span className="absolute top-2.5 left-2.5 rounded-[4px] bg-surface-ad/85 px-2 py-0.5 font-display text-[9px] font-bold uppercase tracking-[0.14em] text-fg-on-ad">
                {v.category}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 p-3.5 text-white">
              <span className="font-display font-bold text-sm truncate group-hover:text-brand transition-colors">
                {v.title}
              </span>
              <ArrowUpRight className="h-4 w-4 shrink-0 text-brand" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
