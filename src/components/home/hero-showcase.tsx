"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Play, Plus, X } from "lucide-react";
import { motion } from "motion/react";
import type { Tournament } from "@/lib/types";
import { formatIST } from "@/lib/utils";
import { useArenaStore } from "@/store/arena-store";
import { playSfx } from "@/lib/sound";

const CARD_ART_BY_GAME: Record<string, string> = {
  bgmi: "/art/card-bgmi.jpg",
  "cod-mobile": "/art/card-codm.jpg",
  "free-fire-max": "/art/card-ffmax.jpg",
  "farlight-84": "/art/card-fl84.jpg",
};

const HOTSPOT_ROLES = [
  {
    code: "01 // BGMI",
    name: "THE ANCHOR",
    detail: "Erangel & Miramar squad rotation caller — Banjara Hills circuit.",
    accent: "#C59B45",
    href: "/tournaments?game=bgmi",
  },
  {
    code: "02 // COD:M",
    name: "THE VANGUARD",
    detail: "Search & Destroy entry duelist — Crimson Arch bracket.",
    accent: "#D7263D",
    href: "/tournaments?game=cod-mobile",
  },
  {
    code: "03 // FF MAX & FL84",
    name: "THE TACTICIAN",
    detail: "High-tempo duo & solo aerial finisher — Old City & HITEC hubs.",
    accent: "#12A594",
    href: "/tournaments?game=free-fire-max",
  },
];

function ArenaDiamondGlyph({ className = "h-12 w-12" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect x="4" y="4" width="22" height="22" fill="#D7263D" />
      <rect x="38" y="4" width="22" height="22" fill="#D7263D" />
      <rect x="4" y="38" width="22" height="22" fill="#D7263D" />
      <rect x="38" y="38" width="22" height="22" fill="#D7263D" />
      <polygon points="32,12 52,32 32,52 12,32" fill="#0D0B14" />
      <polygon points="32,20 44,32 32,44 20,32" fill="#C59B45" />
    </svg>
  );
}

export function HeroShowcase({
  tournaments,
  registerHref,
  tagline,
}: {
  tournaments: Tournament[];
  registerHref: string;
  tagline: string;
}) {
  const setShow3DArena = useArenaStore((s) => s.setShow3DArena);
  const setLiteMode = useArenaStore((s) => s.setLiteMode);
  const [hotspotIdx, setHotspotIdx] = useState<number | null>(null);
  const [pointer, setPointer] = useState({ x: 0, y: 0 });

  const stripCards = tournaments.slice(0, 3);
  const activeRole = hotspotIdx !== null ? HOTSPOT_ROLES[hotspotIdx] : null;

  const open3D = () => {
    void playSfx("click");
    setLiteMode(false);
    setShow3DArena(true);
  };

  return (
    <section
      className="relative w-full overflow-hidden border-b brass-hairline bg-night"
      onMouseMove={(e) => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const rect = e.currentTarget.getBoundingClientRect();
        setPointer({
          x: ((e.clientX - rect.left) / rect.width - 0.5) * 14,
          y: ((e.clientY - rect.top) / rect.height - 0.5) * 8,
        });
      }}
      onMouseLeave={() => setPointer({ x: 0, y: 0 })}
    >
      {/* Full-bleed atmospheric Charminar night backdrop */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <img
          src="/art/arena-bg.jpg"
          alt=""
          className="h-full w-full object-cover opacity-55 mix-blend-lighten"
        />
        <div className="absolute inset-0 editorial-grid-lines" />
        <div className="absolute inset-0 hero-vignette" />
      </div>

      {/* Main Split Hero Canvas */}
      <div className="relative z-10 grid min-h-[540px] lg:min-h-[580px] w-full grid-cols-1 lg:grid-cols-12 items-end">
        {/* Left: Massive Vatic-style stacked display headline */}
        <div className="lg:col-span-6 flex flex-col justify-center px-6 pt-12 pb-10 sm:px-10 lg:px-14 lg:py-16">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-5"
          >
            <h1 className="font-display font-black uppercase text-ivory text-[56px] sm:text-[78px] lg:text-[92px] xl:text-[106px] leading-[0.87] tracking-[-0.02em]">
              <span className="block">Rule Your</span>
              <span className="block">Night</span>
              <span className="block">Esports</span>
              <span className="inline-flex items-center gap-4">
                <span>Arena</span>
                <ArenaDiamondGlyph className="h-11 w-11 sm:h-14 sm:w-14 lg:h-16 lg:w-16 shrink-0" />
              </span>
            </h1>

            <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.22em] text-ivory-muted max-w-md pt-1">
              {tagline}
            </p>

            {/* Dual sharp CTA buttons matching the reference proportion */}
            <div className="flex flex-wrap items-center gap-3 pt-4">
              <Link
                href={registerHref}
                onMouseEnter={() => void playSfx("hover")}
                onClick={() => void playSfx("click")}
                className="chamfer-sm inline-flex h-12 sm:h-13 items-center justify-center gap-2.5 bg-lac px-8 sm:px-10 text-xs font-bold uppercase tracking-[0.18em] text-ivory transition-colors hover:bg-lac-bright"
              >
                Register <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                onClick={open3D}
                onMouseEnter={() => void playSfx("hover")}
                className="inline-flex h-12 sm:h-13 items-center justify-center gap-2.5 border border-ivory/25 bg-night/45 px-7 sm:px-9 text-xs font-bold uppercase tracking-[0.18em] text-ivory transition-colors hover:border-brass hover:text-brass cursor-pointer"
              >
                Explore 3D Arena <Play className="h-3 w-3 fill-current" />
              </button>
            </div>
          </motion.div>
        </div>

        {/* Right: Heroic anime squad artwork + interactive '+' hotspot */}
        <div className="relative lg:col-span-6 flex items-end justify-center lg:justify-end min-h-[340px] sm:min-h-[420px] lg:min-h-[580px] overflow-hidden">
          <img
            src="/art/hero-squad.jpg"
            alt="Original Charminar Arena cel-shaded esports competitors"
            style={{
              transform: `translate3d(${-pointer.x * 0.7}px, ${-pointer.y * 0.5}px, 0)`,
            }}
            className="hero-art-mask relative z-10 w-full max-w-[760px] object-contain object-bottom transition-transform duration-300 ease-out select-none pointer-events-none"
          />

          {/* Interactive glowing '+' hotspot matching the reference */}
          <button
            type="button"
            onClick={() => {
              void playSfx("click");
              setHotspotIdx((prev) =>
                prev === null ? 0 : (prev + 1) % HOTSPOT_ROLES.length,
              );
            }}
            aria-label="Inspect featured squad classes"
            className="absolute left-[74%] top-[61%] z-20 flex h-12 w-12 sm:h-14 sm:w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-lac text-ivory shadow-[0_0_38px_rgba(215,38,61,0.75)] transition-transform duration-200 hover:scale-110 cursor-pointer ring-4 ring-lac/25"
          >
            {activeRole ? <X className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
          </button>

          {activeRole ? (
            <div className="absolute right-5 bottom-6 z-30 w-64 chamfer-sm border brass-rule bg-night/95 p-4 space-y-1.5 backdrop-blur-md">
              <div
                className="text-[10px] font-bold uppercase tracking-[0.2em]"
                style={{ color: activeRole.accent }}
              >
                {activeRole.code}
              </div>
              <div className="font-display text-xl font-extrabold text-ivory">
                {activeRole.name}
              </div>
              <p className="text-xs text-ivory-muted leading-relaxed">{activeRole.detail}</p>
              <Link
                href={activeRole.href}
                className="inline-flex items-center gap-1 pt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-brass hover:underline"
              >
                View Circuit <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
          ) : null}
        </div>
      </div>

      {/* Flush bottom edge-to-edge Tournament Strip (exact Vatic fold composition) */}
      <div className="relative z-20 border-t brass-hairline bg-night/92 backdrop-blur-sm">
        <div className="flex items-center justify-between border-b brass-hairline px-6 py-2.5 sm:px-10 lg:px-14">
          <div className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.22em] text-ivory-muted">
            <span className="h-1 w-1 rounded-full bg-lac" />
            <span>Active Tournament Cards</span>
          </div>
          <Link
            href="/tournaments"
            className="text-[10px] font-bold uppercase tracking-[0.2em] text-ivory/75 hover:text-brass transition-colors"
          >
            All Tournaments →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-white/10">
          {stripCards.map((t) => {
            const slug = t.game?.slug ?? "bgmi";
            const bgImg = CARD_ART_BY_GAME[slug] ?? "/art/card-bgmi.jpg";
            const accent = t.game?.accent_color ?? "#C59B45";
            return (
              <Link
                key={t.id}
                href={`/tournaments/${t.slug}`}
                onMouseEnter={() => void playSfx("hover")}
                className="group relative flex min-h-[146px] flex-col justify-between overflow-hidden px-6 py-4 sm:px-8 transition-colors hover:bg-night-panel/90"
              >
                <img
                  src={bgImg}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35 transition-all duration-300 group-hover:scale-105 group-hover:opacity-55"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-night/95 via-night/80 to-night/55" />

                {/* Top row: bold title + emblem */}
                <div className="relative z-10 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="font-display font-black text-2xl sm:text-3xl leading-[0.95] text-ivory group-hover:text-brass transition-colors line-clamp-2">
                      {t.game?.name ?? t.title}
                    </h2>
                    <div className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-ivory-muted truncate">
                      {t.title}
                    </div>
                  </div>
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center border font-display text-xs font-extrabold bg-night/80"
                    style={{ borderColor: accent, color: accent }}
                  >
                    {t.game?.short_name ?? "CA"}
                  </div>
                </div>

                {/* Bottom row: date // prize pool */}
                <div className="relative z-10 mt-6 flex items-end justify-between gap-3">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ivory-muted">
                    DATE:{" "}
                    {formatIST(t.starts_at, {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                      hour: undefined,
                      minute: undefined,
                    }).replace(" IST", "")}{" "}
                    {"//"} {t.mode.toUpperCase()}
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[9px] font-semibold uppercase tracking-[0.18em] text-ivory-muted">
                      Prize Pool
                    </div>
                    <div className="inline-flex items-center gap-1.5 font-display font-black text-2xl sm:text-3xl leading-none text-ivory">
                      <span
                        className="inline-block h-2.5 w-2.5 rotate-45"
                        style={{ backgroundColor: accent }}
                      />
                      <span>{t.prize_pool_text.replace(" (Sample)", "")}</span>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
