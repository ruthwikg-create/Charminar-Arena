"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import type { Game, HomeBanner, Tournament } from "@/lib/types";
import { formatIST, isSafeExternalUrl } from "@/lib/utils";
import { playSfx } from "@/lib/sound";

const CHAR_ART_BY_INDEX = [
  "/img/banner.jpg",
  "/img/g1.png",
  "/img/g2.png",
  "/img/g3.png",
  "/img/g4.png",
];

const TICKER_ITEMS = [
  "CHARMINAR ARENA",
  "HYDERABAD ESPORTS",
  "FREE ENTRY · ₹0",
  "BGMI · COD:M · FREE FIRE MAX · FARLIGHT 84",
  "LIVE BRACKETS & STANDINGS",
  "ENCRYPTED ROOM VAULT",
];

export function AnnouncementHeroSlider({
  banners,
  games = [],
  tournaments,
  showTournamentStrip = true,
}: {
  banners: HomeBanner[];
  games?: Game[];
  tournaments: Tournament[];
  showTournamentStrip?: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const safeBanners = banners.length > 0 ? banners : [];
  const activeIdx = index % Math.max(1, safeBanners.length);
  const current = safeBanners[activeIdx];
  const deckBanners = safeBanners.slice(0, 4);

  useEffect(() => {
    if (safeBanners.length <= 1 || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % safeBanners.length);
    }, 6500);
    return () => clearInterval(id);
  }, [safeBanners.length, paused]);

  if (!current) return null;

  const totalStr = String(safeBanners.length).padStart(2, "0");
  const idxStr = String(activeIdx + 1).padStart(2, "0");
  const slideImage =
    isSafeExternalUrl(current.image_url) && !current.image_url.startsWith("/art/")
      ? current.image_url
      : (CHAR_ART_BY_INDEX[activeIdx % CHAR_ART_BY_INDEX.length] ?? "/img/banner.jpg");

  const nextSlide = () => {
    void playSfx("click");
    setIndex((i) => (i + 1) % safeBanners.length);
  };
  const prevSlide = () => {
    void playSfx("click");
    setIndex((i) => (i - 1 + safeBanners.length) % safeBanners.length);
  };

  return (
    <section
      className="w-full bg-surface"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      aria-label="Featured announcements"
    >
      {/* 1. Locked-aspect panoramic hero stage: 4:5 portrait on phones, 16:9 widescreen on desktop */}
      <div className="relative w-full overflow-hidden bg-surface-ad">
        <div className="relative w-full aspect-[4/5] md:aspect-[16/9] overflow-hidden bg-surface-ad">
          {safeBanners.map((banner, idx) => {
            const imgSrc =
              isSafeExternalUrl(banner.image_url) && !banner.image_url.startsWith("/art/")
                ? banner.image_url
                : (CHAR_ART_BY_INDEX[idx % CHAR_ART_BY_INDEX.length] ?? "/img/banner.jpg");
            const isActive = idx === activeIdx;
            return (
              <img
                key={banner.id}
                src={imgSrc}
                alt={banner.headline}
                loading="eager"
                fetchPriority={idx === 0 ? "high" : "auto"}
                decoding="async"
                className={`absolute inset-0 h-full w-full object-cover object-[50%_20%] select-none transition-opacity duration-500 motion-reduce:transition-none ${
                  isActive ? "opacity-100 z-[1]" : "opacity-0 z-0 pointer-events-none"
                }`}
              />
            );
          })}

          {/* Subtle bottom-only legibility gradient on desktop (keeps character bright & clear) */}
          <div
            aria-hidden="true"
            className="hidden md:block pointer-events-none absolute inset-x-0 bottom-0 z-[2] h-[44%] bg-gradient-to-t from-[#121519]/92 via-[#121519]/45 to-transparent"
          />

          {/* Compact editorial title + buttons: below unobstructed 4:5 art on phones, bottom-left overlay on desktop */}
          <div className="hidden" aria-hidden="true" />
        </div>

        {/* Single accessible H1 + CTA rail: solid dark strip on phones, bottom-left overlay on desktop */}
        <div className="relative z-[3] bg-surface-stage px-5 py-5 text-white border-t border-line-stage md:border-t-0 md:bg-transparent md:pointer-events-none md:absolute md:inset-x-0 md:top-0 md:aspect-[16/9] md:flex md:items-end md:p-0">
          <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 md:flex-row md:items-end md:justify-between md:px-10 md:pb-8 lg:px-14 lg:pb-10">
            <div className="md:pointer-events-auto max-w-2xl space-y-2.5 md:space-y-3 text-white">
              {current.eyebrow ? (
                <div className="inline-flex flex-wrap items-center gap-2 md:rounded-[6px] md:bg-surface-ad/80 md:border md:border-brand/75 md:px-3 md:py-1 text-[10px] md:text-[11px] font-display font-bold uppercase tracking-[0.2em] text-brand md:backdrop-blur-sm">
                  <span className="h-1.5 w-1.5 rounded-full bg-brand" />
                  <span>{current.eyebrow}</span>
                  {current.publish_status === "draft" ? (
                    <span className="rounded bg-brand px-1.5 py-0.5 text-[9px] text-brand-ink">
                      DRAFT
                    </span>
                  ) : null}
                </div>
              ) : null}

              <h1 className="font-display font-extrabold uppercase text-white text-2xl sm:text-3xl md:text-4xl lg:text-6xl leading-[1.02] md:leading-[0.98] tracking-[0.01em] md:drop-shadow-[0_4px_18px_rgba(0,0,0,0.45)]">
                {current.headline}
              </h1>

              {current.subheadline ? (
                <p className="text-xs sm:text-sm lg:text-base text-fg-on-stage-muted md:text-[#f1efe9] max-w-xl leading-relaxed md:leading-snug md:drop-shadow-[0_2px_10px_rgba(0,0,0,0.55)]">
                  {current.subheadline}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center gap-2.5 md:gap-3 pt-1">
                {isSafeExternalUrl(current.cta_url) ? (
                  <Link
                    href={current.cta_url}
                    onMouseEnter={() => void playSfx("hover")}
                    onClick={() => void playSfx("click")}
                    className="inline-flex h-11 md:h-12 items-center justify-center gap-2 rounded-[8px] bg-brand border border-brand px-5 md:px-7 font-display text-xs font-bold uppercase tracking-[0.12em] text-brand-ink transition-[background-color,color,border-color,transform] duration-150 hover:bg-surface-card hover:border-white active:scale-[0.98] motion-reduce:active:scale-100"
                  >
                    {current.cta_label} <ArrowUpRight className="h-4 w-4" />
                  </Link>
                ) : null}

                {current.secondary_cta_label &&
                current.secondary_cta_url &&
                current.secondary_cta_url !== "#3d" &&
                isSafeExternalUrl(current.secondary_cta_url) ? (
                  <Link
                    href={current.secondary_cta_url}
                    onMouseEnter={() => void playSfx("hover")}
                    onClick={() => void playSfx("click")}
                    className="inline-flex h-11 md:h-12 items-center justify-center gap-2 rounded-[8px] border border-white/40 md:border-white/60 bg-surface-ad/75 px-5 md:px-6 font-display text-xs font-bold uppercase tracking-[0.12em] text-white md:backdrop-blur-sm transition-[background-color,color,border-color,transform] duration-150 hover:bg-surface-stage hover:border-brand hover:text-brand active:scale-[0.98] motion-reduce:active:scale-100"
                  >
                    {current.secondary_cta_label}
                  </Link>
                ) : null}
              </div>
            </div>

            {safeBanners.length > 1 ? (
              <div className="md:pointer-events-auto inline-flex items-center self-start md:self-auto gap-1.5 md:gap-2 rounded-[8px] border border-line-stage md:border-white/20 bg-surface-ad md:bg-surface-ad/80 p-1 md:p-1.5 md:backdrop-blur-sm shrink-0">
                <button
                  type="button"
                  aria-label="Previous banner"
                  onClick={prevSlide}
                  className="inline-flex h-8 w-8 md:h-9 md:w-9 items-center justify-center rounded-[6px] text-white hover:bg-brand hover:text-brand-ink transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-2 font-mono text-[11px] md:text-xs font-semibold text-white tabular-nums">
                  {idxStr} / {totalStr}
                </span>
                <button
                  type="button"
                  aria-label="Next banner"
                  onClick={nextSlide}
                  className="inline-flex h-8 w-8 md:h-9 md:w-9 items-center justify-center rounded-[6px] text-white hover:bg-brand hover:text-brand-ink transition-colors cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* 2. Dark esports ticker ribbon with solid molten-amber action block on the right */}
      <div className="flex items-stretch bg-surface-ad text-white border-b border-line-stage overflow-hidden">
        <div className="arena-ticker-wrap flex-1 overflow-hidden py-3">
          <div className="arena-ticker-track">
            {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-4 px-5 font-display text-[11px] font-bold uppercase tracking-[0.2em] text-fg-on-stage whitespace-nowrap"
              >
                <span className="h-1.5 w-1.5 rotate-45 bg-brand" aria-hidden="true" />
                <span>{item}</span>
              </span>
            ))}
          </div>
        </div>
        {showTournamentStrip ? (
          <Link
            href="/tournaments"
            className="shrink-0 inline-flex items-center gap-2 bg-brand px-4 sm:px-7 font-display text-[11px] font-extrabold uppercase tracking-[0.14em] text-brand-ink hover:bg-brand-hover transition-colors whitespace-nowrap"
          >
            <span className="hidden sm:inline">Explore Events</span>
            <span className="sm:hidden">Events</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        ) : null}
      </div>

      {/* 3. Alabaster Featured Games / Slides band with 4 overhanging cards straddling a solid amber stripe */}
      {deckBanners.length > 0 ? (
        <div className="relative bg-surface pt-10 sm:pt-12">
          {/* Bottom accent stripe behind the lower half of the overhanging cards */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-brand"
          />
          <div className="relative z-10 mx-auto max-w-[1440px] px-6 sm:px-10 lg:px-14 space-y-6 pb-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="inline-flex items-center gap-2 text-[10px] font-display font-bold uppercase tracking-[0.22em] text-brand-strong">
                  <span className="h-[2px] w-5 bg-brand" />
                  <span>Select Game Showcase</span>
                </div>
                <h2 className="font-display font-extrabold text-3xl sm:text-4xl uppercase text-fg mt-1">
                  Featured Arena
                </h2>
              </div>
              <Link
                href="/tournaments"
                className="inline-flex items-center gap-1.5 rounded-[8px] border border-fg bg-surface-card px-4 py-2 font-display text-[11px] font-bold uppercase tracking-[0.12em] text-fg hover:bg-surface-stage hover:text-brand active:scale-[0.98] motion-reduce:active:scale-100 transition-colors shrink-0 self-start sm:self-auto"
              >
                All Tournaments <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {deckBanners.map((b, idx) => {
                const isActive = idx === activeIdx;
                const matchedGame = games[idx];
                const matchedTournament = tournaments[idx];
                const thumbSrc =
                  isSafeExternalUrl(b.image_url) && !b.image_url.startsWith("/art/")
                    ? b.image_url
                    : (matchedGame?.icon_url &&
                        isSafeExternalUrl(matchedGame.icon_url) &&
                        !matchedGame.icon_url.startsWith("/art/")
                        ? matchedGame.icon_url
                        : (CHAR_ART_BY_INDEX[idx % CHAR_ART_BY_INDEX.length] ?? slideImage));

                const statusLabel = matchedTournament
                  ? matchedTournament.status.replaceAll("_", " ")
                  : isActive
                    ? "Featured"
                    : "Active";

                return (
                  <button
                    key={b.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => {
                      void playSfx("click");
                      setIndex(idx);
                    }}
                    className={`group text-left flex flex-col justify-between overflow-hidden rounded-[10px] border transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#181c20] focus-visible:outline-offset-2 ${
                      isActive
                        ? "bg-brand border-fg text-brand-ink shadow-[0_14px_28px_rgba(18,21,25,0.22)]"
                        : "arena-card-rings border-line-stage text-white hover:border-brand shadow-[0_8px_20px_rgba(18,21,25,0.12)]"
                    }`}
                  >
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-surface-ad">
                      <img
                        src={thumbSrc}
                        alt={b.headline}
                        className="h-full w-full object-cover object-[50%_20%] transition-transform duration-300 group-hover:scale-105"
                      />
                      <span
                        className={`absolute top-2.5 left-2.5 rounded-[6px] px-2.5 py-0.5 text-[10px] font-display font-bold uppercase tracking-[0.12em] ${
                          isActive
                            ? "bg-surface-card text-brand-ink"
                            : "border border-white/35 bg-surface-ad/80 text-white"
                        }`}
                      >
                        {statusLabel}
                      </span>
                    </div>

                    <div className="p-4 space-y-1.5">
                      <div
                        className={`text-[10px] font-display font-bold uppercase tracking-[0.18em] ${
                          isActive ? "text-brand-ink/80" : "text-brand"
                        }`}
                      >
                        {b.eyebrow || matchedGame?.short_name || `Slide 0${idx + 1}`}
                      </div>
                      <div
                        className={`font-display font-extrabold text-base leading-snug line-clamp-1 ${
                          isActive ? "text-brand-ink" : "text-white"
                        }`}
                      >
                        {b.headline}
                      </div>
                      <div
                        className={`text-[11px] truncate ${
                          isActive ? "text-brand-ink/85 font-medium" : "text-fg-on-stage-muted"
                        }`}
                      >
                        {matchedTournament
                          ? `${formatIST(matchedTournament.starts_at, {
                              day: "2-digit",
                              month: "short",
                              hour: undefined,
                              minute: undefined,
                            }).replace(" IST", "")} · ${matchedTournament.prize_pool_text.replace(" (Sample)", "")}`
                          : b.cta_label || "View Details"}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
