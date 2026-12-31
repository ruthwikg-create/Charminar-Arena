"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Play } from "lucide-react";
import type {
  Game,
  HomeBanner,
  HomeSection,
  MediaVideo,
  NewsArticle,
  PartnerItem,
  SeasonStanding,
  SocialLink,
  SocialPost,
  Tournament,
} from "@/lib/types";
import type { LeaderboardRow } from "@/lib/scoring";
import { DEFAULT_SITE_BRANDING, type SiteBranding } from "@/lib/site-branding-shared";
import { isSafeExternalUrl } from "@/lib/utils";
import { buildYouTubeEmbedUrl } from "@/lib/youtube";
import {
  openCookieSettingsModal,
  readCookiePreferences,
} from "@/components/providers/cookie-consent";

const BTN_RED =
  "ca-press bg-[#dc1f3a] hover:bg-[#f23652] text-white font-mono font-semibold uppercase text-xs tracking-[0.09em] px-6 h-11 inline-flex items-center gap-2 rounded-full hover:shadow-[0_10px_28px_-10px_rgba(220,31,58,0.85)]";
const BTN_GHOST =
  "ca-press border border-white/25 hover:border-[#dc1f3a] hover:bg-[#dc1f3a]/15 text-white font-mono font-semibold uppercase text-xs tracking-[0.09em] px-6 h-11 inline-flex items-center gap-2 rounded-full backdrop-blur-sm";
const SELECT_CLS =
  "bg-surface-elevated border border-line text-fg focus:border-red-600 outline-none rounded-sm px-3 h-9 text-sm disabled:opacity-40";

const GAME_TAB_LABELS: Record<string, string> = {
  bgmi: "BGMI",
  "free-fire-max": "FREE FIRE",
  "farlight-84": "FARLIGHT 84",
  "cod-mobile": "CODM",
};

export interface MatchResultRow {
  id: string;
  tournamentId: string;
  tournamentTitle: string;
  stage: string;
  matchId: string;
  matchTitle: string;
  teamName: string;
  placement: number;
  placementPoints: number;
  kills: number;
  totalPoints: number;
}

function getSectionMeta(
  sections: HomeSection[],
  key: string,
  fallbackTitle: string,
  fallbackLink?: string,
  fallbackHref?: string,
) {
  const row = sections.find((s) => s.section_key === key);
  // Only override default Figma titles when admin customized them in Supabase (non-s1..s13 IDs)
  const isCustom = Boolean(row && !/^s\d+$/.test(row.id));
  return {
    title: isCustom && row?.title?.trim() ? row.title : fallbackTitle,
    link:
      isCustom && row?.cta_label !== undefined && row?.cta_label !== null
        ? row.cta_label
        : fallbackLink,
    href:
      isCustom && row?.cta_href && isSafeExternalUrl(row.cta_href)
        ? row.cta_href
        : fallbackHref,
    hidden: Boolean(row && (!row.is_visible || row.publish_status !== "published")),
  };
}

function fmtShortDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

function fmtIsoDay(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

function categoryBadgeClass(category: string): string {
  const c = category.toUpperCase();
  if (c === "UPDATE" || c === "PATCH") return "bg-emerald-600 text-white";
  if (c === "NEWS" || c === "ANNOUNCEMENT") return "bg-[#dc1f3a] text-white";
  return "bg-[#d4b98d] text-[#0a0709]";
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();
}

function ShieldIcon({ className = "w-9 h-9 text-[#d4b98d]" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
      <path d="M9 12l2 2 4-4" />
    </svg>
  );
}

export function FigmaPanel({
  title,
  link,
  href,
  className = "",
  children,
}: {
  title: string;
  link?: string;
  href?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={`panel-ds p-5 min-w-0 ${className}`}
    >
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="font-display font-medium text-lg uppercase text-fg">{title}</h2>
        {link && href ? (
          <Link
            href={href}
            className="text-[11px] font-semibold text-crimson-text hover:opacity-80 uppercase whitespace-nowrap shrink-0"
          >
            {link}
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

/* 1. Hero — exact Figma artwork + hit-areas when using /img/hero.jpg; full editable overlay for custom uploads */
export function FigmaHero({
  branding = DEFAULT_SITE_BRANDING,
  heroBanner,
  registerHref,
  watchHref,
  showWatchLive = true,
}: {
  branding?: SiteBranding;
  heroBanner?: HomeBanner | null;
  registerHref?: string;
  watchHref?: string;
  showWatchLive?: boolean;
}) {
  const customBannerImg =
    heroBanner?.image_url &&
    isSafeExternalUrl(heroBanner.image_url) &&
    !heroBanner.image_url.startsWith("/art/")
      ? heroBanner.image_url
      : null;
  const heroImg = customBannerImg ?? branding.heroImageUrl ?? "/img/hero.jpg";
  const isDefaultFigmaBakedHero = heroImg === "/img/hero.jpg";

  const primaryHref =
    registerHref ??
    (isSafeExternalUrl(branding.heroPrimaryHref) ? branding.heroPrimaryHref : "/tournaments");
  const secondaryHref =
    watchHref ??
    (isSafeExternalUrl(branding.heroSecondaryHref) ? branding.heroSecondaryHref : "/schedule");
  const line1 = branding.heroLine1;
  const line2 = branding.heroLine2;
  const eyebrowPrefix = branding.heroEyebrowPrefix;
  const eyebrowAccent = branding.heroEyebrowAccent;
  const subcopy = branding.heroSubcopy;
  const primaryLabel = branding.heroPrimaryLabel;
  const secondaryLabel = branding.heroSecondaryLabel;

  return (
    <section
      aria-label={`${line1} ${line2}`}
      className="relative border-b border-line bg-[#07070a] overflow-hidden"
    >
      {isDefaultFigmaBakedHero ? (
        <div className="hidden lg:flex relative w-full h-[calc(100svh-76px)] min-h-[540px] items-center justify-center bg-[#07070a]">
          {/* Atmospheric stadium extension fills the entire first screen smoothly */}
          <img
            src={heroImg}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-center scale-110 blur-xl opacity-45"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#07070a]/75 via-[#07070a]/20 to-[#07070a]/90"
          />
          {/* Crisp uncropped Figma artwork + exact aligned clickable hit-areas */}
          <div className="relative z-10 w-full aspect-[1536/495]">
            <img
              src={heroImg}
              alt=""
              className="w-full h-full object-contain block [mask-image:linear-gradient(to_bottom,transparent,black_8%,black_92%,transparent)]"
            />
            <h1 className="sr-only">
              {line1} {line2}. {eyebrowPrefix} {eyebrowAccent}
            </h1>
            <Link
              href={primaryHref}
              aria-label={primaryLabel}
              className="absolute hover:bg-white/10 rounded-sm transition-colors"
              style={{ left: "4.36%", top: "64%", width: "8.5%", height: "7.7%" }}
            />
            {showWatchLive ? (
              <Link
                href={secondaryHref}
                aria-label={secondaryLabel}
                className="absolute hover:bg-white/10 rounded-sm transition-colors"
                style={{ left: "13.8%", top: "64%", width: "7.9%", height: "7.7%" }}
              />
            ) : null}
          </div>
        </div>
      ) : (
        <div className="hidden lg:block relative w-full h-[calc(100svh-76px)] min-h-[540px] overflow-hidden bg-black text-white">
          <img src={heroImg} alt="" className="absolute inset-0 w-full h-full object-cover opacity-80" />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/45 to-transparent"
          />
          <div className="relative h-full px-12 flex flex-col justify-center max-w-2xl">
            <h1 className="font-display font-bold uppercase leading-[0.95] text-7xl xl:text-8xl [text-shadow:0_2px_18px_rgba(0,0,0,0.65)]">
              <span className="block text-white">{line1}</span>
              <span className="block text-[#ff5e74]">{line2}</span>
            </h1>
            <p className="font-display font-bold text-2xl uppercase mt-4 text-white [text-shadow:0_1px_10px_rgba(0,0,0,0.6)]">
              {eyebrowPrefix} <span className="text-red-500">{eyebrowAccent}</span>
            </p>
            <p className="text-base text-zinc-100 mt-3 [text-shadow:0_1px_8px_rgba(0,0,0,0.7)]">{subcopy}</p>
            <div className="flex flex-wrap gap-3.5 mt-6">
              <Link href={primaryHref} className={BTN_RED}>
                {primaryLabel} <ArrowRight className="w-4 h-4" />
              </Link>
              {showWatchLive ? (
                <Link href={secondaryHref} className={BTN_GHOST}>
                  {secondaryLabel}
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* Mobile / tablet hero — fills complete first screen with live editable text */}
      <div className="lg:hidden relative h-[calc(100svh-76px)] min-h-[520px] overflow-hidden bg-black text-white">
        <img
          src={heroImg}
          alt=""
          className="absolute inset-0 w-full h-full object-cover object-[70%_50%] opacity-60"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-transparent"
        />
        <div className="relative px-4 py-10 flex flex-col justify-center h-full max-w-md">
          <h1 className="font-display font-bold uppercase leading-[0.95] text-[58px] [text-shadow:0_2px_16px_rgba(0,0,0,0.7)]">
            <span className="block text-white">{line1}</span>
            <span className="block text-[#ff5e74]">{line2}</span>
          </h1>
          <p className="font-display font-bold text-xl uppercase mt-4 text-white [text-shadow:0_1px_10px_rgba(0,0,0,0.65)]">
            {eyebrowPrefix} <span className="text-red-500">{eyebrowAccent}</span>
          </p>
          <p className="text-[15px] text-zinc-100 mt-3 [text-shadow:0_1px_8px_rgba(0,0,0,0.75)]">{subcopy}</p>
          <div className="flex flex-wrap gap-3.5 mt-6">
            <Link href={primaryHref} className={BTN_RED}>
              {primaryLabel} <ArrowRight className="w-4 h-4" />
            </Link>
            {showWatchLive ? (
              <Link href={secondaryHref} className={BTN_GHOST}>
                {secondaryLabel}
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

/* 2. Live Tournament & Announcement Banner Carousel (ONLY real added records) */
type BannerSlide =
  | {
      kind: "tournament";
      id: string;
      badge: string;
      badgeTone: "red" | "gold";
      headline: string;
      subheadline: string;
      imageUrl: string | null;
      startsAt: string;
      isLive: boolean;
      primaryLabel: string;
      primaryHref: string;
      secondaryLabel: string;
      secondaryHref: string;
    }
  | {
      kind: "banner";
      id: string;
      badge: string;
      badgeTone: "red" | "gold";
      headline: string;
      subheadline: string;
      imageUrl: string | null;
      startsAt: null;
      isLive: false;
      primaryLabel: string;
      primaryHref: string;
      secondaryLabel: null;
      secondaryHref: null;
    };

function BannerCountdown({ targetIso }: { targetIso: string }) {
  const [parts, setParts] = useState<{ d: string; h: string; m: string; s: string; done: boolean }>({
    d: "--",
    h: "--",
    m: "--",
    s: "--",
    done: false,
  });

  useEffect(() => {
    const update = () => {
      const diff = new Date(targetIso).getTime() - Date.now();
      if (!Number.isFinite(diff) || diff <= 0) {
        setParts({ d: "00", h: "00", m: "00", s: "00", done: true });
        return;
      }
      const totalSec = Math.floor(diff / 1000);
      const d = Math.floor(totalSec / 86400);
      const h = Math.floor((totalSec % 86400) / 3600);
      const m = Math.floor((totalSec % 3600) / 60);
      const s = totalSec % 60;
      setParts({
        d: String(d).padStart(2, "0"),
        h: String(h).padStart(2, "0"),
        m: String(m).padStart(2, "0"),
        s: String(s).padStart(2, "0"),
        done: false,
      });
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [targetIso]);

  if (parts.done) {
    return (
      <span className="inline-flex items-center gap-1.5 border border-red-500 bg-red-600/90 px-2.5 py-1 font-display text-[11px] font-black uppercase tracking-wider text-white">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> Starting / Live Now
      </span>
    );
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5" aria-label="Tournament countdown">
      {[
        { v: parts.d, l: "D" },
        { v: parts.h, l: "H" },
        { v: parts.m, l: "M" },
        { v: parts.s, l: "S" },
      ].map((unit) => (
        <span
          key={unit.l}
          className="inline-flex min-w-[44px] flex-col items-center border border-[#dc1f3a]/55 bg-[#09060b]/85 px-2 py-1 text-center backdrop-blur-sm rounded-[4px]"
        >
          <span className="font-display text-sm sm:text-base font-normal leading-none text-[#f2eef0] tabular-nums">
            {unit.v}
          </span>
          <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wider text-white/70">
            {unit.l}
          </span>
        </span>
      ))}
    </div>
  );
}

export function FigmaAnnouncements({
  banners,
  tournaments = [],
}: {
  banners: HomeBanner[];
  tournaments?: Tournament[];
}) {
  const slides = useMemo<BannerSlide[]>(() => {
    const tournamentSlides: BannerSlide[] = tournaments
      .filter((t) => t.status === "live" || t.status === "registration_open" || t.status === "closed")
      .map((t) => {
        const isLive = t.status === "live";
        const isOpen = t.status === "registration_open";
        const gameLabel = t.game?.short_name || t.game?.name || "Tournament";
        const img =
          t.banner_url && isSafeExternalUrl(t.banner_url) && !t.banner_url.startsWith("/art/")
            ? t.banner_url
            : null;
        return {
          kind: "tournament" as const,
          id: `t-${t.id}`,
          badge: `${gameLabel} · ${t.mode.toUpperCase()} · ${isLive ? "LIVE" : isOpen ? "OPEN" : "UPCOMING"}`,
          badgeTone: isLive ? "red" : "gold",
          headline: t.title,
          subheadline: (t.description || "").replace(/\s+/g, " ").trim().slice(0, 140),
          imageUrl: img,
          startsAt: t.starts_at,
          isLive,
          primaryLabel: isOpen ? "Register Now" : "View Tournament",
          primaryHref: isOpen ? `/register/${t.slug}` : `/tournaments/${t.slug}`,
          secondaryLabel: "Details",
          secondaryHref: `/tournaments/${t.slug}`,
        };
      });

    const bannerSlides: BannerSlide[] = banners.map((b) => ({
      kind: "banner" as const,
      id: `b-${b.id}`,
      badge: b.eyebrow || "Announcement",
      badgeTone: "gold",
      headline: b.headline,
      subheadline: b.subheadline || "",
      imageUrl:
        b.image_url && isSafeExternalUrl(b.image_url) && !b.image_url.startsWith("/art/")
          ? b.image_url
          : null,
      startsAt: null,
      isLive: false,
      primaryLabel: b.cta_label || "View Tournaments",
      primaryHref:
        (b.cta_url && isSafeExternalUrl(b.cta_url) ? b.cta_url : null) ??
        (b.link_url && isSafeExternalUrl(b.link_url) ? b.link_url : "/tournaments"),
      secondaryLabel: null,
      secondaryHref: null,
    }));

    return [...tournamentSlides, ...bannerSlides];
  }, [banners, tournaments]);

  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (slides.length < 2) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const id = window.setInterval(() => setIdx((x) => (x + 1) % slides.length), 6500);
    return () => window.clearInterval(id);
  }, [slides.length]);

  if (slides.length === 0) return null;
  const activeIndex = idx % slides.length;
  const slide = slides[activeIndex]!;

  return (
    <section
      aria-roledescription={slides.length > 1 ? "carousel" : undefined}
      aria-label="Active Tournaments and Announcements"
      className="group relative border border-line rounded-sm overflow-hidden bg-[#07070a] min-h-[260px] md:min-h-[300px] text-white"
    >
      {slide.imageUrl ? (
        <img
          src={slide.imageUrl}
          alt={slide.headline}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
        />
      ) : null}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-black via-black/80 to-black/30"
      />
      <div className="relative p-5 sm:p-8 md:p-10 flex flex-col justify-between gap-4 min-h-[260px] md:min-h-[300px] max-w-3xl">
        <div className="space-y-3">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.14em] ${
              slide.badgeTone === "red"
                ? "bg-[#dc1f3a] text-white"
                : "bg-[#d4b98d] text-[#0a0709]"
            }`}
          >
            {slide.badge}
          </span>
          <h2 className="font-display font-bold uppercase text-2xl sm:text-4xl md:text-5xl leading-[1.02] text-white">
            {slide.headline}
          </h2>
          {slide.subheadline ? (
            <p className="text-xs sm:text-sm text-zinc-200 max-w-xl line-clamp-2">
              {slide.subheadline}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:flex-wrap">
          {slide.kind === "tournament" && slide.startsAt ? (
            slide.isLive ? (
              <span className="inline-flex items-center gap-1.5 border border-red-500 bg-red-600/90 px-3 py-1.5 font-display text-xs font-black uppercase tracking-wider text-white w-fit">
                <span className="h-2 w-2 animate-pulse rounded-full bg-white" /> Live Now
              </span>
            ) : (
              <BannerCountdown targetIso={slide.startsAt} />
            )
          ) : null}

          <div className="flex flex-wrap items-center gap-2.5">
            <Link href={slide.primaryHref} className={BTN_RED}>
              {slide.primaryLabel} <ArrowRight className="w-4 h-4" />
            </Link>
            {slide.secondaryLabel && slide.secondaryHref ? (
              <Link href={slide.secondaryHref} className={BTN_GHOST}>
                {slide.secondaryLabel}
              </Link>
            ) : null}
          </div>
        </div>
      </div>

      {slides.length > 1 ? (
        <>
          <div className="absolute right-3 top-3 sm:top-1/2 sm:-translate-y-1/2 flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Previous slide"
              onClick={() => setIdx((x) => (x - 1 + slides.length) % slides.length)}
              className="h-8 w-8 grid place-items-center rounded-sm border border-white/25 bg-black/65 text-white hover:border-white cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Next slide"
              onClick={() => setIdx((x) => (x + 1) % slides.length)}
              className="h-8 w-8 grid place-items-center rounded-sm border border-white/25 bg-black/65 text-white hover:border-white cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div
            role="tablist"
            aria-label="Tournament and announcement slides"
            className="absolute bottom-3 right-4 flex gap-2"
          >
            {slides.map((item, k) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={k === activeIndex}
                aria-label={item.headline}
                onClick={() => setIdx(k)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  k === activeIndex ? "w-6 bg-red-600" : "w-3 bg-white/40 hover:bg-white"
                }`}
              />
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}

function CountdownValue({ targetIso }: { targetIso: string }) {
  const [text, setText] = useState("00D : 00H : 00M : 00S");

  useEffect(() => {
    const update = () => {
      const diff = new Date(targetIso).getTime() - Date.now();
      if (!Number.isFinite(diff) || diff <= 0) {
        setText("LIVE SOON");
        return;
      }
      const totalSec = Math.floor(diff / 1000);
      const d = Math.floor(totalSec / 86400);
      const h = Math.floor((totalSec % 86400) / 3600);
      const m = Math.floor((totalSec % 3600) / 60);
      const s = totalSec % 60;
      setText(
        `${String(d).padStart(2, "0")}D : ${String(h).padStart(2, "0")}H : ${String(m).padStart(2, "0")}M : ${String(s).padStart(2, "0")}S`,
      );
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [targetIso]);

  return <span className="font-display text-sm sm:text-base text-fg tabular-nums">{text}</span>;
}

/* 3. Overview 2-Column Row: Featured Tournaments | Live Leaderboard */
export function FigmaOverviewRow({
  tournaments,
  seasonStandings,
  overallRows,
  games,
  sections = [],
  branding = DEFAULT_SITE_BRANDING,
  showLeaderboards = true,
  viewerTeamIds = [],
}: {
  tournaments: Tournament[];
  seasonStandings: SeasonStanding[];
  overallRows: LeaderboardRow[];
  games: Game[];
  sections?: HomeSection[];
  branding?: SiteBranding;
  showLeaderboards?: boolean;
  showRoadmap?: boolean;
  viewerTeamIds?: string[];
}) {
  const viewerTeams = useMemo(() => new Set(viewerTeamIds), [viewerTeamIds]);
  const [tab, setTab] = useState("overall");
  const featuredTwo = tournaments.slice(0, 2);
  const lbMeta = getSectionMeta(sections, "standings_mini", "Live Leaderboard", "VIEW ALL", "/leaderboards");

  const visibleRows = useMemo(() => {
    if (tab === "overall") {
      return overallRows.slice(0, 5).map((r) => ({
        id: r.team_id,
        teamId: r.team_id,
        rank: r.rank,
        name: r.team_name,
        points: r.total_points,
      }));
    }
    return [...seasonStandings]
      .filter((s) => s.game_id === tab)
      .sort((a, b) => b.season_points - a.season_points || b.wins - a.wins)
      .slice(0, 5)
      .map((s, idx) => ({
        id: s.id,
        teamId: s.team_id,
        rank: idx + 1,
        name: s.team_name,
        points: s.season_points,
      }));
  }, [overallRows, seasonStandings, tab]);

  const hasLeaderboardData = overallRows.length > 0 || seasonStandings.length > 0;
  const shouldShowLeaderboard = showLeaderboards && hasLeaderboardData;
  const gridClass = shouldShowLeaderboard ? "lg:grid-cols-2" : "lg:grid-cols-1";

  return (
    <div className={`grid gap-4 ${gridClass}`}>
      <FigmaPanel title="Featured Tournaments">
        {featuredTwo.length === 0 ? (
          <p className="text-sm text-fg-muted py-10 text-center">
            No active tournaments published yet.
          </p>
        ) : (
          <div className={`grid gap-4 ${featuredTwo.length === 1 ? "sm:grid-cols-1" : "sm:grid-cols-2"}`}>
            {featuredTwo.map((t, idx) => {
              const isPrimary = idx === 0;
              const isLive = t.status === "live";
              const tag = isPrimary
                ? isLive
                  ? branding.featuredCard1Tag
                  : "OPEN"
                : branding.featuredCard2Tag;
              const tagCls = isLive
                ? "bg-[#dc1f3a] text-white"
                : "bg-[#d4b98d] text-[#0a0709]";
              const subLabel =
                t.stage_label ||
                (isPrimary ? branding.featuredCard1Sub : branding.featuredCard2Sub);
              const customBanner =
                t.banner_url && isSafeExternalUrl(t.banner_url) && !t.banner_url.startsWith("/art/")
                  ? t.banner_url
                  : null;

              return (
                <div
                  key={t.id}
                  className="bg-surface-elevated border border-line rounded-sm p-4 text-center min-h-[208px] flex flex-col items-center"
                >
                  <span
                    className={`self-start text-[9px] font-bold px-1.5 py-0.5 rounded-[2px] uppercase ${tagCls}`}
                  >
                    {tag}
                  </span>
                  {customBanner ? (
                    <div className="mt-2 w-full max-w-md overflow-hidden rounded-sm border border-line bg-black aspect-[16/7]">
                      <img
                        src={customBanner}
                        alt={t.title}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ) : (
                    <img
                      src={
                        isPrimary
                          ? branding.featuredCard1Emblem
                          : branding.featuredCard2Emblem
                      }
                      alt=""
                      className="h-[84px] w-auto -mt-2 object-contain"
                    />
                  )}
                  <h3
                    className={`font-display font-medium text-xl mt-3 uppercase leading-tight line-clamp-2 ${
                      isPrimary ? "text-brand-strong" : "text-cyan-text"
                    }`}
                  >
                    {t.title}
                  </h3>
                  <p className="text-[11px] text-fg-muted mt-1 uppercase">{subLabel}</p>
                  <p className="text-xs mt-1 mb-3">
                    {isLive ? (
                      <span className="text-crimson-text font-semibold">
                        {branding.featuredCard1LiveText}
                      </span>
                    ) : (
                      <CountdownValue targetIso={t.starts_at} />
                    )}
                  </p>
                  <Link
                    href={`/tournaments/${t.slug}`}
                    className="mt-auto border border-line-strong hover:bg-surface-card text-fg text-[11px] font-medium uppercase px-5 py-1.5 rounded-sm transition-colors"
                  >
                    {t.status === "registration_open"
                      ? "Register Now"
                      : isPrimary
                        ? branding.featuredCard1Btn
                        : branding.featuredCard2Btn}
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </FigmaPanel>

      {shouldShowLeaderboard ? (
        <FigmaPanel title={lbMeta.title} link={lbMeta.link} href={lbMeta.href}>
          <div
            role="tablist"
            aria-label="Leaderboard game filter"
            className="flex gap-4 overflow-x-auto text-[10px] font-semibold border-b border-line -mx-1 px-1 mb-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "overall"}
              onClick={() => setTab("overall")}
              className={`pb-2 whitespace-nowrap border-b-2 uppercase cursor-pointer transition-colors ${
                tab === "overall"
                  ? "border-red-600 text-fg"
                  : "border-transparent text-fg-muted hover:text-fg"
              }`}
            >
              OVERALL
            </button>
            {games.map((g) => (
              <button
                key={g.id}
                type="button"
                role="tab"
                aria-selected={tab === g.id}
                onClick={() => setTab(g.id)}
                className={`pb-2 whitespace-nowrap border-b-2 uppercase cursor-pointer transition-colors ${
                  tab === g.id
                    ? "border-red-600 text-fg"
                    : "border-transparent text-fg-muted hover:text-fg"
                }`}
              >
                {GAME_TAB_LABELS[g.slug] ?? g.short_name}
              </button>
            ))}
          </div>

          {visibleRows.length === 0 ? (
            <p className="text-xs text-fg-muted py-8 text-center">
              No scores recorded for this game yet.
            </p>
          ) : (
            <div>
              {visibleRows.map((row, i) => (
                <div
                  key={row.id}
                  className="flex items-center h-9 border-b border-line text-xs font-medium text-fg hover:bg-surface-elevated/60 px-1 transition-colors"
                >
                  <span
                    className={`w-6 tabular-nums ${
                      i === 0 || i === 2 ? "text-brand-strong font-bold" : "text-fg-secondary"
                    }`}
                  >
                    {row.rank}
                  </span>
                  <img
                    src={branding.rankShields[Math.min(i, branding.rankShields.length - 1)] ?? "/img/t1.png"}
                    alt=""
                    className="w-6 h-6 mr-3 shrink-0 object-contain"
                  />
                  <span className="flex-1 uppercase truncate">
                    {row.name}
                    {row.teamId && viewerTeams.has(row.teamId) ? (
                      <span className="ml-2 align-middle bg-brand px-1.5 py-0.5 text-[9px] font-bold text-brand-ink">
                        YOU
                      </span>
                    ) : null}
                  </span>
                  <span className="pr-2 tabular-nums shrink-0">{row.points} PTS</span>
                </div>
              ))}
            </div>
          )}
        </FigmaPanel>
      ) : null}
    </div>
  );
}

/* 3b. Full-width 10-stage Tournament Roadmap band (seamless #050507 obsidian emblem stage) */
export function FigmaTournamentRoadmap({
  sections = [],
  branding = DEFAULT_SITE_BRANDING,
}: {
  sections?: HomeSection[];
  branding?: SiteBranding;
}) {
  const roadmapMeta = getSectionMeta(
    sections,
    "series",
    "Tournament Roadmap",
    "VIEW FULL SCHEDULE",
    "/schedule",
  );
  const stages = branding.roadmapStages;
  if (stages.length === 0) return null;

  return (
    <section
      aria-label={roadmapMeta.title}
      className="ca-block bg-[#050507] p-5 sm:p-8 text-[#fafafa]"
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-4">
        <div className="flex items-center gap-3">
          <span className="h-5 w-1 -skew-x-12 bg-[#dc1f3a] shrink-0" />
          <h2 className="font-display text-xl sm:text-2xl uppercase text-[#f2eef0]">
            {roadmapMeta.title}
          </h2>
        </div>
        {roadmapMeta.link && roadmapMeta.href ? (
          <Link
            href={roadmapMeta.href}
            className="text-[11px] font-semibold font-mono uppercase tracking-[0.12em] text-[#ff5e74] hover:text-[#f2eef0] whitespace-nowrap shrink-0"
          >
            {roadmapMeta.link}
          </Link>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
        {stages.map((stage, i) => {
          const num = `${String(i + 1).padStart(2, "0")}.`;
          const accent = stage.accent || "#dc1f3a";
          return (
            <div
              key={`${num}-${stage.title}`}
              className="group flex flex-col items-center text-center"
            >
              <div className="relative flex h-28 w-28 sm:h-32 sm:w-32 items-center justify-center">
                <img
                  src={stage.img}
                  alt={stage.title}
                  className="h-full w-full object-contain transition-transform duration-300 ease-out group-hover:scale-[1.07]"
                />
              </div>
              <div
                className="mt-2 font-display text-xs font-black tracking-[0.12em]"
                style={{ color: accent }}
              >
                {num}
              </div>
              <h3 className="mt-1 font-display text-sm sm:text-[15px] font-black uppercase leading-tight text-[#fafafa]">
                {stage.title}
              </h3>
              {stage.description ? (
                <p className="mt-1.5 max-w-[200px] text-[11px] leading-snug text-[#b5b5be]">
                  {stage.description}
                </p>
              ) : null}
              {stage.date ? (
                <span
                  className="mt-1.5 text-[10px] font-bold uppercase tracking-[0.12em]"
                  style={{ color: accent }}
                >
                  {stage.date}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* 4. 2-Column Row: Play Your Game (dynamic from Admin -> Games) + Latest News */
export function FigmaGamesAndNewsRow({
  games = [],
  news,
  sections = [],
  branding = DEFAULT_SITE_BRANDING,
  activeCountsByGame = {},
  showGames = true,
  showNews = true,
}: {
  games?: Game[];
  news: NewsArticle[];
  sections?: HomeSection[];
  branding?: SiteBranding;
  activeCountsByGame?: Record<string, number>;
  showGames?: boolean;
  showNews?: boolean;
}) {
  const latest = news.slice(0, 3);
  const shouldShowNews = showNews && latest.length > 0;
  if (!showGames && !shouldShowNews) return null;
  const gamesMeta = getSectionMeta(sections, "games", "Play Your Game");
  const newsMeta = getSectionMeta(sections, "news", "Latest News", "VIEW ALL NEWS", "/news");

  const visibleGames = games.filter((g) => g.active !== false);

  return (
    <div
      className={`grid gap-4 ${
        showGames && shouldShowNews ? "lg:grid-cols-[5fr_4fr]" : "lg:grid-cols-1"
      }`}
    >
      {showGames ? (
        <section
          id="games"
          className="bg-surface-card border border-line rounded-sm p-4 scroll-mt-24"
        >
          <div className="flex items-center gap-3 mb-4">
            <span className="w-1 h-4 bg-red-600 -skew-x-12 shrink-0" />
            <h2
              data-live-section="games"
              className="font-display font-medium text-lg uppercase whitespace-nowrap text-fg"
            >
              {gamesMeta.title}
            </h2>
            <div className="flex-1 h-px bg-line" />
            <Link
              href="/tournaments"
              className="text-[11px] font-semibold text-crimson-text hover:opacity-80 uppercase whitespace-nowrap shrink-0"
            >
              VIEW ALL
            </Link>
          </div>
          {visibleGames.length === 0 ? (
            <p className="text-sm text-fg-muted py-6">
              No games added yet. Add games and logos anytime from Admin → Games.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {visibleGames.map((g) => {
                const uploadedLogo =
                  g.icon_url &&
                  isSafeExternalUrl(g.icon_url) &&
                  !g.icon_url.startsWith("/art/") &&
                  !/^\/img\/g[1-4]\.png$/i.test(g.icon_url)
                    ? g.icon_url
                    : null;
                const openCount = activeCountsByGame[g.slug] ?? 0;

                return (
                  <Link
                    key={g.id}
                    href={`/tournaments?game=${encodeURIComponent(g.slug)}`}
                    aria-label={g.name}
                    title={g.name}
                    className="ca-press group relative flex aspect-video flex-col items-center justify-center overflow-hidden rounded-[4px] border border-line bg-surface-stage px-3 py-2 text-center text-fg-on-stage transition-colors hover:border-[#dc1f3a]"
                  >
                    {uploadedLogo ? (
                      <img
                        src={uploadedLogo}
                        alt={g.name}
                        className="absolute inset-0 h-full w-full object-contain p-2 transition-transform duration-300 ease-out group-hover:scale-[1.06]"
                      />
                    ) : (
                      <>
                        <span className="font-display text-sm sm:text-base uppercase leading-tight tracking-[0.04em] text-fg-on-stage group-hover:text-[#ff5e74] transition-colors line-clamp-2">
                          {g.short_name || g.name}
                        </span>
                        <span className="mt-1.5 inline-flex items-center gap-1 text-[9px] font-mono font-semibold uppercase tracking-[0.14em] text-fg-on-stage-muted">
                          {openCount > 0 ? `${openCount} Open` : "View"}
                          <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </>
                    )}
                    {openCount > 0 && uploadedLogo ? (
                      <span className="absolute top-1.5 right-1.5 bg-[#dc1f3a] px-1.5 py-0.5 text-[9px] font-mono font-bold uppercase leading-none text-white rounded-[2px]">
                        {openCount} Open
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      {shouldShowNews ? (
        <section className="bg-surface-card border border-line rounded-sm p-4 overflow-hidden min-w-0">
          <div className="flex items-center gap-3 mb-4">
            <h2 className="font-display font-medium text-lg uppercase whitespace-nowrap text-fg">
              {newsMeta.title}
            </h2>
            <div className="flex-1 h-px bg-line" />
            {newsMeta.link && newsMeta.href ? (
              <Link
                href={newsMeta.href}
                className="text-[11px] font-semibold text-crimson-text hover:opacity-80 uppercase whitespace-nowrap shrink-0"
              >
                {newsMeta.link}
              </Link>
            ) : null}
          </div>
          {latest.length === 0 ? (
            <p className="text-sm text-fg-muted py-6">{branding.newsEmptyText}</p>
          ) : (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {latest.map((item) => (
                <Link
                  key={item.id}
                  href={`/news/${item.slug}`}
                  className="min-w-[180px] flex-1 bg-surface-elevated border border-line hover:border-line-strong rounded-sm p-3 transition-colors"
                >
                  <span
                    className={`${categoryBadgeClass(item.category)} text-[9px] font-bold px-1.5 py-0.5 rounded-[2px] uppercase inline-block`}
                  >
                    {item.category}
                  </span>
                  <h3 className="text-[13px] font-medium leading-[1.35] mt-3 text-fg line-clamp-2">
                    {item.title}
                  </h3>
                  <p className="text-[11px] text-fg-muted mt-3">
                    {fmtIsoDay(item.published_at)}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}

/* 5. Points Standings Panel with 2-tier underline tabs */
export function FigmaPointsStandings({
  standings,
  games,
  sections = [],
  branding = DEFAULT_SITE_BRANDING,
  viewerTeamIds = [],
}: {
  standings: SeasonStanding[];
  games: Game[];
  sections?: HomeSection[];
  branding?: SiteBranding;
  viewerTeamIds?: string[];
}) {
  const viewerTeams = useMemo(() => new Set(viewerTeamIds), [viewerTeamIds]);
  const meta = getSectionMeta(sections, "standings", "Points Standings", "VIEW ALL", "/leaderboards");
  const gameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of games) {
      map.set(g.id, GAME_TAB_LABELS[g.slug] ?? g.short_name);
    }
    return map;
  }, [games]);

  const seriesList = useMemo(
    () => Array.from(new Set(standings.map((s) => s.series_name).filter(Boolean))),
    [standings],
  );
  const [selectedSeries, setSelectedSeries] = useState("");
  const [selectedGame, setSelectedGame] = useState("ALL");

  const activeSeries = seriesList.includes(selectedSeries)
    ? selectedSeries
    : (seriesList[0] ?? "");

  const availableGames = useMemo(() => {
    const ids = new Set(
      standings
        .filter((s) => s.series_name === activeSeries && s.game_id)
        .map((s) => s.game_id as string),
    );
    return Array.from(ids).map((id) => ({
      id,
      label: gameMap.get(id) ?? "ALL",
    }));
  }, [activeSeries, gameMap, standings]);

  const rows = useMemo(() => {
    return standings
      .filter(
        (s) =>
          s.series_name === activeSeries &&
          (selectedGame === "ALL" || s.game_id === selectedGame),
      )
      .sort((a, b) => b.season_points - a.season_points || b.wins - a.wins);
  }, [activeSeries, selectedGame, standings]);

  return (
    <FigmaPanel title={meta.title} link={meta.link} href={meta.href}>
      {seriesList.length === 0 ? (
        <p className="text-sm text-fg-muted py-6 text-center">
          {branding.standingsEmptyText}
        </p>
      ) : (
        <>
          <div className="flex gap-5 overflow-x-auto border-b border-line text-[11px] font-semibold mb-3">
            {seriesList.map((series) => (
              <button
                key={series}
                type="button"
                onClick={() => {
                  setSelectedSeries(series);
                  setSelectedGame("ALL");
                }}
                className={`pb-2 whitespace-nowrap border-b-2 uppercase cursor-pointer transition-colors ${
                  activeSeries === series
                    ? "border-red-600 text-fg"
                    : "border-transparent text-fg-muted hover:text-fg"
                }`}
              >
                {series}
              </button>
            ))}
          </div>

          <div className="flex gap-5 overflow-x-auto border-b border-line text-[11px] font-semibold mb-3">
            <button
              type="button"
              onClick={() => setSelectedGame("ALL")}
              className={`pb-2 whitespace-nowrap border-b-2 uppercase cursor-pointer transition-colors ${
                selectedGame === "ALL"
                  ? "border-red-600 text-fg"
                  : "border-transparent text-fg-muted hover:text-fg"
              }`}
            >
              ALL
            </button>
            {availableGames.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelectedGame(g.id)}
                className={`pb-2 whitespace-nowrap border-b-2 uppercase cursor-pointer transition-colors ${
                  selectedGame === g.id
                    ? "border-red-600 text-fg"
                    : "border-transparent text-fg-muted hover:text-fg"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs font-medium min-w-[420px]">
              <thead>
                <tr className="text-[10px] text-fg-muted text-left uppercase">
                  <th className="py-1.5 w-12">RANK</th>
                  <th>TEAM</th>
                  <th>GAME</th>
                  <th className="text-right">SEASON PTS</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const rank = i + 1;
                  return (
                    <tr
                      key={r.id}
                      className="border-t border-line h-9 hover:bg-surface-elevated/60 text-fg transition-colors"
                    >
                      <td className={rank <= 3 ? "text-brand-strong font-bold tabular-nums" : "tabular-nums"}>
                        {rank}
                      </td>
                      <td className="uppercase">
                        {r.team_name}
                        {r.team_id && viewerTeams.has(r.team_id) ? (
                          <span className="ml-2 align-middle bg-brand px-1.5 py-0.5 text-[9px] font-bold text-brand-ink">
                            YOU
                          </span>
                        ) : null}
                      </td>
                      <td className="text-fg-muted uppercase">
                        {r.game_id ? (gameMap.get(r.game_id) ?? "OPEN") : "OPEN"}
                      </td>
                      <td className="text-right tabular-nums">{r.season_points} PTS</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </FigmaPanel>
  );
}

/* 6. Latest Match Results Panel with 3 cascading dropdowns */
export function FigmaLatestResults({
  results,
  sections = [],
  branding = DEFAULT_SITE_BRANDING,
}: {
  results: MatchResultRow[];
  sections?: HomeSection[];
  branding?: SiteBranding;
}) {
  const meta = getSectionMeta(sections, "results", "Latest Match Results", "VIEW ALL", "/brackets");
  const [tournament, setTournament] = useState("");
  const [stage, setStage] = useState("");
  const [match, setMatch] = useState("");

  const tournaments = useMemo(
    () => Array.from(new Set(results.map((r) => r.tournamentTitle).filter(Boolean))),
    [results],
  );
  const stages = useMemo(
    () =>
      Array.from(
        new Set(
          results
            .filter((r) => r.tournamentTitle === tournament)
            .map((r) => r.stage)
            .filter(Boolean),
        ),
      ),
    [results, tournament],
  );
  const matches = useMemo(
    () =>
      Array.from(
        new Set(
          results
            .filter((r) => r.tournamentTitle === tournament && r.stage === stage)
            .map((r) => r.matchTitle)
            .filter(Boolean),
        ),
      ),
    [results, stage, tournament],
  );

  const rows = useMemo(
    () =>
      results
        .filter(
          (r) =>
            r.tournamentTitle === tournament &&
            r.stage === stage &&
            r.matchTitle === match,
        )
        .sort((a, b) => a.placement - b.placement),
    [match, results, stage, tournament],
  );

  return (
    <FigmaPanel title={meta.title} link={meta.link} href={meta.href}>
      <div className="flex flex-wrap gap-3 mb-4">
        <select
          aria-label="Filter results by tournament"
          value={tournament}
          onChange={(e) => {
            setTournament(e.target.value);
            setStage("");
            setMatch("");
          }}
          className={`${SELECT_CLS} flex-1 min-w-[140px]`}
        >
          <option value="">Tournament</option>
          {tournaments.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter results by stage"
          disabled={!tournament}
          value={stage}
          onChange={(e) => {
            setStage(e.target.value);
            setMatch("");
          }}
          className={`${SELECT_CLS} flex-1 min-w-[140px]`}
        >
          <option value="">Stage</option>
          {stages.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter results by match"
          disabled={!stage}
          value={match}
          onChange={(e) => setMatch(e.target.value)}
          className={`${SELECT_CLS} flex-1 min-w-[140px]`}
        >
          <option value="">Match</option>
          {matches.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </div>

      {!match ? (
        <p className="text-sm text-fg-muted py-6 text-center">
          {branding.resultsEmptyText}
        </p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-fg-muted py-6 text-center">No data found.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs font-medium min-w-[420px]">
            <thead>
              <tr className="text-[10px] text-fg-muted text-left uppercase">
                <th className="py-1.5 w-12">RANK</th>
                <th>TEAM</th>
                <th className="text-right">PLACEMENT PTS</th>
                <th className="text-right">KILLS</th>
                <th className="text-right">TOTAL</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.id}
                  className="border-t border-line h-9 hover:bg-surface-elevated/60 text-fg transition-colors"
                >
                  <td className={r.placement === 1 ? "text-brand-strong font-bold tabular-nums" : "tabular-nums"}>
                    {r.placement}
                  </td>
                  <td className="uppercase">{r.teamName}</td>
                  <td className="text-right tabular-nums">{r.placementPoints}</td>
                  <td className="text-right tabular-nums">{r.kills}</td>
                  <td className="text-right font-semibold tabular-nums">{r.totalPoints}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </FigmaPanel>
  );
}

/* 7. Media Panel (YouTube embeds gated by cookie consent) */
export function FigmaMediaPanel({
  videos,
  tournaments,
  games,
  sections = [],
  branding = DEFAULT_SITE_BRANDING,
}: {
  videos: MediaVideo[];
  tournaments: Tournament[];
  games: Game[];
  sections?: HomeSection[];
  branding?: SiteBranding;
}) {
  const meta = getSectionMeta(sections, "media", "Media", "VIEW ALL", "/media");
  const [selectedTournament, setSelectedTournament] = useState("ALL");
  const [selectedGame, setSelectedGame] = useState("ALL");
  const [playingId, setPlayingId] = useState("");
  const [mediaAllowed, setMediaAllowed] = useState(false);

  useEffect(() => {
    const sync = () => setMediaAllowed(Boolean(readCookiePreferences()?.mediaEmbeds));
    const t = window.setTimeout(sync, 0);
    window.addEventListener("charminar:cookies-updated", sync);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("charminar:cookies-updated", sync);
    };
  }, []);

  const tournamentTitleMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const t of tournaments) m.set(t.id, t.title);
    return m;
  }, [tournaments]);

  const gameLabelMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const g of games) m.set(g.id, GAME_TAB_LABELS[g.slug] ?? g.short_name);
    return m;
  }, [games]);

  const validVideos = useMemo(
    () => videos.filter((v) => /^[A-Za-z0-9_-]{11}$/.test(v.youtube_video_id)),
    [videos],
  );

  const tournamentOptions = useMemo(
    () =>
      Array.from(
        new Set(validVideos.map((v) => v.tournament_id).filter(Boolean) as string[]),
      ).map((id) => ({ id, label: tournamentTitleMap.get(id) ?? "Tournament" })),
    [tournamentTitleMap, validVideos],
  );

  const gameOptions = useMemo(
    () =>
      Array.from(
        new Set(validVideos.map((v) => v.game_id).filter(Boolean) as string[]),
      ).map((id) => ({ id, label: gameLabelMap.get(id) ?? "Arena" })),
    [gameLabelMap, validVideos],
  );

  const list = useMemo(
    () =>
      validVideos
        .filter(
          (v) =>
            (selectedTournament === "ALL" || v.tournament_id === selectedTournament) &&
            (selectedGame === "ALL" || v.game_id === selectedGame),
        )
        .slice(0, 3),
    [selectedGame, selectedTournament, validVideos],
  );

  return (
    <FigmaPanel title={meta.title} link={meta.link} href={meta.href}>
      <div className="flex flex-wrap gap-3 mb-4">
        <select
          aria-label="Filter media by tournament"
          value={selectedTournament}
          onChange={(e) => setSelectedTournament(e.target.value)}
          className={SELECT_CLS}
        >
          <option value="ALL">All tournaments</option>
          {tournamentOptions.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter media by game"
          value={selectedGame}
          onChange={(e) => setSelectedGame(e.target.value)}
          className={SELECT_CLS}
        >
          <option value="ALL">All games</option>
          {gameOptions.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      {list.length === 0 ? (
        <p className="text-sm text-fg-muted py-6 text-center">{branding.mediaEmptyText}</p>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {list.map((v) => {
            const tLabel = v.tournament_id
              ? (tournamentTitleMap.get(v.tournament_id) ?? v.category)
              : v.category;
            const gLabel = v.game_id
              ? (gameLabelMap.get(v.game_id) ?? "ARENA")
              : "ARENA";

            return (
              <article
                key={v.id}
                className="bg-surface-elevated border border-line rounded-sm overflow-hidden"
              >
                <div className="aspect-video bg-[#0c0c10] relative">
                  {playingId === v.id && mediaAllowed ? (
                    <iframe
                      className="absolute inset-0 w-full h-full"
                      src={`${buildYouTubeEmbedUrl(v.youtube_video_id)}&autoplay=1`}
                      title={v.title}
                      allow="autoplay; encrypted-media; picture-in-picture"
                      allowFullScreen
                      referrerPolicy="strict-origin-when-cross-origin"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (mediaAllowed) {
                          setPlayingId(v.id);
                        } else {
                          openCookieSettingsModal();
                        }
                      }}
                      aria-label={`Play ${v.title}`}
                      className="absolute inset-0 grid place-items-center bg-[#0c0c10] hover:bg-white/5 cursor-pointer transition-colors"
                    >
                      <span className="w-12 h-12 border border-white/40 rounded-full grid place-items-center text-white">
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      </span>
                    </button>
                  )}
                </div>
                <div className="p-3">
                  <div className="text-[10px] text-crimson-text font-semibold uppercase truncate">
                    {tLabel} - {gLabel}
                  </div>
                  <h3 className="text-sm font-medium mt-1 text-fg line-clamp-1">
                    {v.title}
                  </h3>
                  <p className="text-[11px] text-fg-muted mt-1">
                    {fmtShortDate(v.published_at)}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </FigmaPanel>
  );
}

/* 8. Social Panel */
export function FigmaSocialPanel({
  links,
  posts,
  sections = [],
}: {
  links: SocialLink[];
  posts: SocialPost[];
  sections?: HomeSection[];
}) {
  if (links.length === 0) return null;
  const meta = getSectionMeta(sections, "social", "Social");

  const latestByPlatform = new Map<string, SocialPost>();
  for (const p of posts) {
    const key = p.platform.toLowerCase();
    if (!latestByPlatform.has(key)) latestByPlatform.set(key, p);
  }

  return (
    <FigmaPanel title={meta.title}>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {links.map((s) => {
          const safeUrl = isSafeExternalUrl(s.url) ? s.url : "#";
          const post = latestByPlatform.get(s.platform.toLowerCase());
          const postHref =
            post?.post_url && isSafeExternalUrl(post.post_url)
              ? post.post_url
              : safeUrl;

          return (
            <div
              key={s.id}
              className="bg-surface-elevated border border-line rounded-sm p-4 flex flex-col"
            >
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-display uppercase text-lg text-fg hover:text-crimson-text transition-colors"
              >
                {s.label || s.platform}
              </a>
              <span className="text-[11px] text-fg-muted">{s.handle}</span>
              {post?.caption ? (
                <a
                  href={postHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[13px] text-fg-secondary hover:text-fg mt-3 leading-5 line-clamp-2 transition-colors"
                >
                  {post.caption}
                </a>
              ) : null}
            </div>
          );
        })}
      </div>
    </FigmaPanel>
  );
}

/* 9. Partner Teams and Sponsors Panel */
export function FigmaPartnersPanel({
  partners,
  sections = [],
}: {
  partners: PartnerItem[];
  sections?: HomeSection[];
}) {
  if (partners.length === 0) return null;
  const meta = getSectionMeta(sections, "partners", "Partner Teams and Sponsors");

  return (
    <FigmaPanel title={meta.title}>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {partners.map((p) => {
          const href =
            p.link_url && isSafeExternalUrl(p.link_url) ? p.link_url : "/teams";
          const kindLabel = p.kind === "partner_team" ? "TEAM" : "SPONSOR";
          const code = p.badge_text?.trim() || getInitials(p.name);
          const customLogo =
            p.logo_url && isSafeExternalUrl(p.logo_url) && !p.logo_url.startsWith("/art/")
              ? p.logo_url
              : null;

          return (
            <Link
              key={p.id}
              href={href}
              className="bg-surface-elevated border border-line hover:border-line-strong rounded-sm h-24 px-2 flex flex-col items-center justify-center gap-1 transition-colors"
            >
              {customLogo ? (
                <img
                  src={customLogo}
                  alt=""
                  className="w-9 h-9 object-contain shrink-0"
                />
              ) : (
                <ShieldIcon className="w-9 h-9 text-[#d4b98d]" />
              )}
              <span className="font-display text-sm uppercase text-center text-fg leading-tight line-clamp-1">
                {p.name}
              </span>
              <span className="text-[9px] text-fg-muted uppercase">
                {code} - {kindLabel}
              </span>
            </Link>
          );
        })}
      </div>
    </FigmaPanel>
  );
}
