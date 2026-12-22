"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import type { HomeBanner } from "@/lib/types";
import { isSafeExternalUrl } from "@/lib/utils";
import { playSfx } from "@/lib/sound";

/**
 * Wide bordered secondary carousel directly below the hero (matches Figma Community preview:
 * "CHAMPIONSHIP SERIES / GRAND FINALS - 27 MAY" + bottom-right red/gray pill indicators).
 * Displays `banners.slice(1)` so it never duplicates the primary hero slide on initial load.
 * Uses only exported Figma / Admin `banner.image_url` — zero substituted artwork.
 */
export function SecondaryPromoBanner({ banners }: { banners: HomeBanner[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const secondarySlides = banners.length > 1 ? banners.slice(1) : [];
  const activeIdx = index % Math.max(1, secondarySlides.length);
  const current = secondarySlides[activeIdx];

  useEffect(() => {
    if (secondarySlides.length <= 1 || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => {
      if (!document.hidden) setIndex((i) => (i + 1) % secondarySlides.length);
    }, 6500);
    return () => clearInterval(id);
  }, [secondarySlides.length, paused, activeIdx]);

  if (!current) return null;

  const slideArtUrl =
    current.image_url && isSafeExternalUrl(current.image_url) ? current.image_url : null;
  const ctaHref = isSafeExternalUrl(current.cta_url) ? current.cta_url : "/tournaments";
  const idxStr = String(activeIdx + 1).padStart(2, "0");
  const totalStr = String(secondarySlides.length).padStart(2, "0");

  const nextSlide = () => {
    void playSfx("click");
    setIndex((i) => (i + 1) % secondarySlides.length);
  };

  const prevSlide = () => {
    void playSfx("click");
    setIndex((i) => (i - 1 + secondarySlides.length) % secondarySlides.length);
  };

  return (
    <section
      className="w-full bg-surface pt-4 pb-2"
      aria-label="Featured tournament spotlight"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div className="mx-auto max-w-[1680px] px-4 sm:px-8 lg:px-12 xl:px-14">
        <div className="group relative overflow-hidden rounded-[2px] border border-white/12 bg-[#07080c] text-white min-h-[190px] sm:min-h-[206px] 2xl:min-h-[212px] flex items-center">
          {/* Identical fixed-crop artwork slot across every slide */}
          {slideArtUrl ? (
            <img
              key={slideArtUrl}
              src={slideArtUrl}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-40"
            />
          ) : null}

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-[18%] w-40 -skew-x-[24deg] opacity-22"
            style={{
              background:
                "linear-gradient(90deg, transparent, rgba(217,30,36,0.58), transparent)",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(90deg, rgba(6,7,10,0.96) 0%, rgba(6,7,10,0.88) 46%, rgba(6,7,10,0.45) 78%, rgba(6,7,10,0.72) 100%)",
            }}
          />

          <div className="relative z-10 w-full flex flex-col sm:flex-row sm:items-end sm:justify-between">
            <div className="px-6 pt-5 pb-4 sm:px-10 sm:py-6 flex flex-col gap-2 max-w-2xl">
              <h2 className="font-condensed font-extrabold uppercase text-[32px] sm:text-[42px] 2xl:text-[48px] leading-[0.92] tracking-[-0.01em] text-white">
                {current.headline}
              </h2>

              {current.subheadline ? (
                <p className="text-xs sm:text-[14px] text-[#cbd2dc] max-w-xl leading-relaxed line-clamp-2">
                  {current.subheadline}
                </p>
              ) : null}

              <div className="pt-2">
                <Link
                  href={ctaHref}
                  onMouseEnter={() => void playSfx("hover")}
                  onClick={() => void playSfx("click")}
                  className="inline-flex h-10 sm:h-11 items-center gap-2 rounded-[2px] bg-[var(--figma-red)] px-6 font-condensed text-[12px] font-extrabold uppercase tracking-[0.1em] text-white hover:bg-[var(--figma-red-hover)] transition-colors"
                >
                  {current.cta_label || "Register now"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {secondarySlides.length > 1 ? (
              <div className="px-6 pb-4 sm:px-6 sm:pb-5 flex items-center gap-2.5 shrink-0">
                <div className="flex items-center gap-1 rounded-[2px] border border-white/10 bg-black/35 p-0.5 opacity-45 hover:opacity-100 focus-within:opacity-100 transition-opacity">
                  <button
                    type="button"
                    aria-label="Previous banner"
                    onClick={prevSlide}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-[2px] text-white/85 hover:bg-[var(--figma-red)] hover:text-white transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <span className="px-1 font-mono text-[10px] font-semibold text-white/90 tabular-nums">
                    {idxStr} / {totalStr}
                  </span>
                  <button
                    type="button"
                    aria-label="Next banner"
                    onClick={nextSlide}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-[2px] text-white/85 hover:bg-[var(--figma-red)] hover:text-white transition-colors cursor-pointer"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5" role="tablist" aria-label="Banner slides">
                  {secondarySlides.map((b, idx) => {
                    const isActive = idx === activeIdx;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-label={`Show slide ${idx + 1}: ${b.headline}`}
                        onClick={() => {
                          void playSfx("click");
                          setIndex(idx);
                        }}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          isActive
                            ? "w-7 bg-[var(--figma-red)]"
                            : "w-3 bg-white/35 hover:bg-white/60"
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
