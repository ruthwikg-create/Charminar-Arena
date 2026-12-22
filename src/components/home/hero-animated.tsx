"use client";

import Link from "next/link";
import { ArrowRight, Play } from "lucide-react";
import type { Game, HomeBanner, Tournament } from "@/lib/types";
import { isSafeExternalUrl } from "@/lib/utils";
import { playSfx } from "@/lib/sound";

/** Split headline so first word sits crisp white and remaining words glow gold (exact Figma layout). */
function splitTwoToneHeadline(headline: string): { lead: string; accent: string } {
  const words = headline.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) return { lead: headline, accent: "" };
  return {
    lead: words[0] ?? "",
    accent: words.slice(1).join(" "),
  };
}

/**
 * Full-width dark obsidian Hero matching Figma `1920px` Home layout & copy:
 * - Headline: "BATTLE" (white) / "BEYOND LIMITS" (gold) — editable via Admin → Home Banners
 * - Tagline: "EVERY MATCH. EVERY MOMENT. LEGENDARY." ("LEGENDARY." in red)
 * - Two-line body text + crimson "REGISTER NOW →" arrow CTA + outlined "WATCH LIVE ▷" play CTA
 * - Strictly NO generated or substituted raster images: renders `banner.image_url` only when
 *   supplied from exported Figma `design/assets/` or Admin CMS, locked to identical aspect/crop.
 */
export function HeroAnimated({
  banners,
  showMediaCta = true,
}: {
  banners: HomeBanner[];
  games?: Game[];
  tournaments?: Tournament[];
  nextTournament?: Tournament | null;
  showMediaCta?: boolean;
}) {
  const primary = banners[0];
  const headline = primary?.headline || "Battle Beyond Limits";
  const { lead, accent } = splitTwoToneHeadline(headline);
  const subcopy =
    primary?.subheadline || "The ultimate showdown of champions.\nOne arena. Infinite glory.";
  const subcopyLines = subcopy
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const primaryHref =
    primary?.cta_url && isSafeExternalUrl(primary.cta_url) ? primary.cta_url : "/tournaments";
  const primaryLabel = primary?.cta_label || "Register now";
  const secondaryHref =
    primary?.secondary_cta_url && isSafeExternalUrl(primary.secondary_cta_url)
      ? primary.secondary_cta_url
      : "/media";
  const secondaryLabel = primary?.secondary_cta_label || "Watch Live";

  const heroArtUrl =
    primary?.image_url && isSafeExternalUrl(primary.image_url) ? primary.image_url : null;

  const eyebrowWords = (primary?.eyebrow || "Every Match. Every Moment. Legendary.")
    .replace(/\s*·\s*/g, ". ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const taglineLead = eyebrowWords.slice(0, -1).join(" ");
  const taglineAccent = eyebrowWords[eyebrowWords.length - 1] ?? "";

  return (
    <section
      className="relative w-full overflow-hidden border-b border-white/10 bg-[#050609] text-white"
      aria-label="Featured announcements"
    >
      {/* Exported Figma / Admin artwork only — locked identical crop across slides */}
      {heroArtUrl ? (
        <img
          src={heroArtUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
      ) : null}

      {/* Obsidian & subtle crimson/cyan/gold stage light layers (no substitute images) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="absolute left-[14%] -top-[30%] h-[170%] w-[18%] rotate-[28deg] opacity-30"
          style={{
            background:
              "linear-gradient(90deg, transparent, rgba(217,30,36,0.68) 50%, transparent)",
          }}
        />
        <div
          className="absolute right-[10%] -top-[28%] h-[168%] w-[14%] -rotate-[24deg] opacity-28"
          style={{
            background:
              "linear-gradient(90deg, transparent, rgba(34,199,232,0.62) 50%, transparent)",
          }}
        />
        <div
          className="absolute right-[24%] top-[52%] h-[420px] w-[520px] -translate-y-1/2 rounded-full blur-3xl opacity-35"
          style={{
            background:
              "radial-gradient(circle, rgba(245,182,50,0.45) 0%, rgba(217,30,36,0.16) 44%, transparent 72%)",
          }}
        />
        {/* Left editorial dark scrim ensuring >= 12:1 headline legibility */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, rgba(5,6,9,0.94) 0%, rgba(5,6,9,0.78) 38%, rgba(5,6,9,0.28) 70%, rgba(5,6,9,0.58) 100%)",
          }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-20"
          style={{
            background: "linear-gradient(180deg, transparent 0%, rgba(5,6,9,0.92) 100%)",
          }}
        />
      </div>

      {/* Main foreground matching 1920px Figma typography scale, weights, line heights & alignment */}
      <div className="relative z-10 mx-auto max-w-[1680px] px-5 sm:px-10 lg:px-12 xl:px-14 flex items-center min-h-[380px] sm:min-h-[400px] lg:min-h-[410px] 2xl:min-h-[415px] py-8">
        <div className="max-w-[680px] space-y-3">
          <h1 className="font-condensed font-extrabold uppercase text-[50px] sm:text-[62px] lg:text-[72px] 2xl:text-[82px] leading-[0.87] tracking-[-0.015em]">
            <span className="block text-white">{lead}</span>
            {accent ? <span className="block text-[var(--figma-gold)]">{accent}</span> : null}
          </h1>

          <p className="font-condensed font-bold uppercase text-base sm:text-[20px] 2xl:text-[22px] tracking-[0.04em] leading-tight text-white">
            {taglineLead ? `${taglineLead} ` : ""}
            <span className="text-[var(--figma-red)]">{taglineAccent}</span>
          </p>

          <div className="text-sm sm:text-[15px] 2xl:text-[16px] text-[#cbd2dc] max-w-[420px] leading-[1.5]">
            {subcopyLines.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3.5 pt-3">
            <Link
              href={primaryHref}
              onMouseEnter={() => void playSfx("hover")}
              onClick={() => void playSfx("click")}
              className="inline-flex h-11 sm:h-12 items-center justify-center gap-2.5 rounded-[2px] bg-[var(--figma-red)] px-6 sm:px-7 font-condensed text-[13px] font-extrabold uppercase tracking-[0.1em] text-white hover:bg-[var(--figma-red-hover)] transition-colors"
            >
              {primaryLabel}
              <ArrowRight className="h-4 w-4" />
            </Link>

            {showMediaCta ? (
              <Link
                href={secondaryHref}
                onMouseEnter={() => void playSfx("hover")}
                onClick={() => void playSfx("click")}
                className="inline-flex h-11 sm:h-12 items-center justify-center gap-2.5 rounded-[2px] border border-white/35 bg-[#080a0f]/60 px-6 sm:px-7 font-condensed text-[13px] font-bold uppercase tracking-[0.1em] text-white backdrop-blur-sm hover:border-white transition-colors"
              >
                {secondaryLabel}
                <Play className="h-3.5 w-3.5" />
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
