"use client";

import { useState } from "react";
import Link from "next/link";
import { Shield, Swords, Target, Trophy } from "lucide-react";
import type { Game, SeasonStanding, Tournament } from "@/lib/types";
import type { LeaderboardRow } from "@/lib/scoring";

const GAME_TAB_LABELS: Record<string, string> = {
  bgmi: "BGMI",
  "free-fire-max": "FREE FIRE",
  "farlight-84": "FARLIGHT 84",
  "cod-mobile": "CODM",
};

/** Ornate metallic winged golden crown crest SVG matching Featured Card 1 in Figma `1:3`. */
function GoldenWingedCrownCrest() {
  return (
    <svg
      viewBox="0 0 160 140"
      className="h-24 w-auto drop-shadow-[0_0_24px_rgba(242,176,53,0.5)] transition-transform duration-300 group-hover:scale-105"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="featGoldA" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fff0b8" />
          <stop offset="45%" stopColor="#f2a629" />
          <stop offset="100%" stopColor="#8c4f08" />
        </linearGradient>
        <linearGradient id="featGoldEdge" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffdd7a" />
          <stop offset="100%" stopColor="#21170a" />
        </linearGradient>
      </defs>
      {/* Soaring angular wings */}
      <polygon points="8,36 46,52 54,70 24,62" fill="url(#featGoldA)" stroke="#23190b" strokeWidth="2" />
      <polygon points="18,66 50,74 56,90 30,84" fill="url(#featGoldA)" stroke="#23190b" strokeWidth="2" />
      <polygon points="152,36 114,52 106,70 136,62" fill="url(#featGoldA)" stroke="#23190b" strokeWidth="2" />
      <polygon points="142,66 110,74 104,90 130,84" fill="url(#featGoldA)" stroke="#23190b" strokeWidth="2" />
      {/* Central crown & shield */}
      <polygon
        points="42,40 58,56 70,38 80,22 90,38 102,56 118,40 110,82 80,108 50,82"
        fill="url(#featGoldA)"
        stroke="#22170a"
        strokeWidth="2.5"
      />
      <polygon points="80,32 88,48 80,62 72,48" fill="#17120c" stroke="#ffe296" strokeWidth="1.5" />
      {/* Charminar arch center shield */}
      <path
        d="M52,82 L80,64 L108,82 L100,112 L80,126 L60,112 Z"
        fill="#16120c"
        stroke="url(#featGoldEdge)"
        strokeWidth="2.5"
      />
      <path d="M70,114 V96 C70,90 74.5,85 80,82 C85.5,85 90,90 90,96 V114" fill="none" stroke="url(#featGoldA)" strokeWidth="4" />
    </svg>
  );
}

/** Ornate metallic ice-blue crossed swords shield SVG matching Featured Card 2 in Figma `1:3`. */
function BlueCrossedSwordsCrest() {
  return (
    <svg
      viewBox="0 0 160 140"
      className="h-24 w-auto drop-shadow-[0_0_24px_rgba(34,199,232,0.5)] transition-transform duration-300 group-hover:scale-105"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="featBlueA" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#d8f8ff" />
          <stop offset="45%" stopColor="#35b9e8" />
          <stop offset="100%" stopColor="#124a80" />
        </linearGradient>
        <linearGradient id="featSteel" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#778ba6" />
          <stop offset="100%" stopColor="#101826" />
        </linearGradient>
      </defs>
      {/* Crossed blades */}
      <polygon points="28,22 44,20 124,114 114,120" fill="url(#featBlueA)" stroke="#0c1522" strokeWidth="2" />
      <polygon points="132,22 116,20 36,114 46,120" fill="url(#featBlueA)" stroke="#0c1522" strokeWidth="2" />
      {/* Angular side wings */}
      <polygon points="12,50 48,60 54,78 24,72" fill="url(#featBlueA)" stroke="#0b1522" strokeWidth="2" />
      <polygon points="148,50 112,60 106,78 136,72" fill="url(#featBlueA)" stroke="#0b1522" strokeWidth="2" />
      {/* Steel shield body */}
      <path
        d="M52,44 L80,32 L108,44 L104,92 L80,118 L56,92 Z"
        fill="url(#featSteel)"
        stroke="url(#featBlueA)"
        strokeWidth="3"
      />
      {/* Glowing center crest diamond */}
      <polygon points="80,50 96,72 80,98 64,72" fill="#0d2238" stroke="#62ddfa" strokeWidth="2" />
      <polygon points="80,58 88,72 80,88 72,72" fill="url(#featBlueA)" />
    </svg>
  );
}

/** Tiny metallic shield icon matching the Live Leaderboard rows in Figma `1:3`. */
function RankShield({ rank }: { rank: number }) {
  const fill =
    rank === 1
      ? "#f2b035"
      : rank === 2
        ? "#cbd2dc"
        : rank === 3
          ? "#d47c3c"
          : "#3f4959";
  const inner = rank <= 3 ? "#0c0f15" : "#151921";

  return (
    <svg viewBox="0 0 24 26" className="h-5 w-5 shrink-0" aria-hidden="true">
      <path
        d="M12 1 L22 5 V13 C22 19 17.5 23 12 25 C6.5 23 2 19 2 13 V5 Z"
        fill={fill}
        stroke="rgba(0,0,0,0.4)"
        strokeWidth="1"
      />
      <path d="M12 5 L18 7.5 V12.5 C18 16.5 15.2 19.5 12 21 C8.8 19.5 6 16.5 6 12.5 V7.5 Z" fill={inner} />
      <polygon points="12,8 15,12 12,17 9,12" fill={fill} opacity="0.9" />
    </svg>
  );
}

/**
 * Exact 3-column above-the-fold portal strip matching Figma `1:3`:
 * 1) FEATURED TOURNAMENTS — 2 crest cards (`LIVE` red / `UPCOMING` gold)
 * 2) LIVE LEADERBOARD — `VIEW ALL`, horizontal tabs (`OVERALL` + real DB games), tight ranked PTS rows
 * 3) TOURNAMENT ROADMAP — `VIEW FULL SCHEDULE`, 4 large glowing rotated diamond nodes + dotted connectors
 */
export function PortalTrio({
  tournaments,
  seasonStandings,
  overallRows,
  games,
}: {
  tournaments: Tournament[];
  seasonStandings: SeasonStanding[];
  overallRows: LeaderboardRow[];
  games: Game[];
  seasonName?: string;
}) {
  const [selectedTab, setSelectedTab] = useState<string>("overall");
  const featuredTwo = tournaments.slice(0, 2);

  const visibleRows =
    selectedTab === "overall"
      ? overallRows.slice(0, 4).map((r) => ({
          id: r.team_id,
          rank: r.rank,
          name: r.team_name,
          points: r.total_points,
        }))
      : [...seasonStandings]
          .filter((s) => s.game_id === selectedTab)
          .sort((a, b) => b.season_points - a.season_points || b.wins - a.wins)
          .slice(0, 4)
          .map((s, idx) => ({
            id: s.id,
            rank: idx + 1,
            name: s.team_name,
            points: s.season_points,
          }));

  const roadmapStages = [
    {
      step: "01",
      title: "Open Qualifiers",
      href: "/tournaments?status=registration_open",
      icon: Target,
      tone: "crimson" as const,
    },
    {
      step: "02",
      title: "Playoffs",
      href: "/brackets",
      icon: Shield,
      tone: "silver" as const,
    },
    {
      step: "03",
      title: "Semifinals",
      href: "/schedule",
      icon: Swords,
      tone: "silver" as const,
    },
    {
      step: "04",
      title: "Grand Finals",
      href: "/leaderboards",
      icon: Trophy,
      tone: "gold" as const,
    },
  ];

  return (
    <section className="w-full bg-surface border-b border-line pt-3 pb-7">
      <div className="mx-auto max-w-[1680px] px-4 sm:px-8 lg:px-12 xl:px-14 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* 1. FEATURED TOURNAMENTS */}
        <div className="lg:col-span-4 rounded-[2px] border border-line bg-surface-card p-4 flex flex-col gap-3">
          <h2 className="font-condensed font-extrabold uppercase text-[19px] tracking-[0.02em] text-fg">
            Featured Tournaments
          </h2>

          {featuredTwo.length === 0 ? (
            <div className="flex-1 flex items-center justify-center rounded-[2px] border border-line bg-surface-elevated p-6 text-center text-xs text-fg-muted">
              No active tournaments published yet.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 flex-1">
              {featuredTwo.map((t, idx) => {
                const isLive = t.status === "live";
                const badgeText = isLive
                  ? "LIVE"
                  : t.status === "registration_open"
                    ? "UPCOMING"
                    : t.status.replaceAll("_", " ").toUpperCase();
                const isPrimaryCrest = idx === 0;

                return (
                  <Link
                    key={t.id}
                    href={`/tournaments/${t.slug}`}
                    title={t.title}
                    className={`group relative flex flex-col items-center justify-center overflow-hidden rounded-[2px] border p-3 min-h-[146px] transition-all ${
                      isPrimaryCrest
                        ? "border-brand/25 bg-[#090b10] hover:border-brand/70"
                        : "border-cyan/25 bg-[#090d14] hover:border-cyan/70"
                    }`}
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background: isPrimaryCrest
                          ? "radial-gradient(circle at 50% 52%, rgba(242,176,53,0.22), transparent 68%)"
                          : "radial-gradient(circle at 50% 52%, rgba(34,199,232,0.22), transparent 68%)",
                      }}
                    />

                    {/* Corner status pill */}
                    <span
                      className={`absolute top-2 left-2 z-10 inline-flex items-center gap-1 rounded-[2px] px-2 py-0.5 font-condensed text-[9px] font-extrabold uppercase tracking-[0.12em] ${
                        isLive
                          ? "bg-[#d91e24] text-white"
                          : "bg-[#f2b035] text-[#0a0c10]"
                      }`}
                    >
                      {badgeText}
                    </span>

                    <div className="relative z-10 mt-3">
                      {isPrimaryCrest ? <GoldenWingedCrownCrest /> : <BlueCrossedSwordsCrest />}
                    </div>

                    <span className="sr-only">{t.title}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* 2. LIVE LEADERBOARD */}
        <div className="lg:col-span-4 rounded-[2px] border border-line bg-surface-card p-4 flex flex-col gap-2.5 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-condensed font-extrabold uppercase text-[19px] tracking-[0.02em] text-fg">
              Live Leaderboard
            </h2>
            <Link
              href="/leaderboards"
              className="font-condensed text-[10px] font-bold uppercase tracking-[0.12em] text-crimson-text hover:underline shrink-0"
            >
              View All
            </Link>
          </div>

          <div
            role="tablist"
            aria-label="Leaderboard game filter"
            className="flex items-center gap-2.5 overflow-x-auto border-b border-line"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedTab === "overall"}
              onClick={() => setSelectedTab("overall")}
              className={`shrink-0 whitespace-nowrap pb-1.5 font-condensed text-[10px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer border-b-2 ${
                selectedTab === "overall"
                  ? "border-fg text-fg"
                  : "border-transparent text-fg-muted hover:text-fg"
              }`}
            >
              Overall
            </button>
            {games.map((g) => {
              const tabLabel = GAME_TAB_LABELS[g.slug] ?? g.short_name;
              const isActive = selectedTab === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSelectedTab(g.id)}
                  className={`shrink-0 whitespace-nowrap pb-1.5 font-condensed text-[10px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer border-b-2 ${
                    isActive
                      ? "border-crimson text-fg"
                      : "border-transparent text-fg-muted hover:text-fg"
                  }`}
                >
                  {tabLabel}
                </button>
              );
            })}
          </div>

          <div className="flex-1 divide-y divide-line">
            {visibleRows.length === 0 ? (
              <div className="py-6 text-center text-xs text-fg-muted">
                No scores recorded for this game yet.
              </div>
            ) : (
              visibleRows.map((row) => {
                const rankColor =
                  row.rank === 1
                    ? "text-[#f2b035]"
                    : row.rank === 2
                      ? "text-fg-secondary"
                      : row.rank === 3
                        ? "text-[#d47c3c]"
                        : "text-fg-muted";

                return (
                  <div
                    key={row.id}
                    className="flex items-center justify-between gap-2.5 py-2 text-sm"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-3.5 text-center font-condensed font-extrabold text-sm tabular-nums ${rankColor}`}
                      >
                        {row.rank}
                      </span>
                      <RankShield rank={row.rank} />
                      <span className="font-condensed font-bold uppercase tracking-[0.03em] text-[13px] text-fg truncate">
                        {row.name}
                      </span>
                    </div>
                    <span className="shrink-0 font-condensed font-extrabold text-[13px] tracking-[0.04em] text-fg tabular-nums">
                      {row.points} PTS
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* 3. TOURNAMENT ROADMAP (4 connected glowing diamonds) */}
        <div className="lg:col-span-4 rounded-[2px] border border-line bg-surface-card p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-condensed font-extrabold uppercase text-[19px] tracking-[0.02em] text-fg">
              Tournament Roadmap
            </h2>
            <Link
              href="/schedule"
              className="font-condensed text-[10px] font-bold uppercase tracking-[0.12em] text-crimson-text hover:underline shrink-0"
            >
              View Full Schedule
            </Link>
          </div>

          <div className="flex-1 flex items-center justify-center px-1 py-4">
            <div className="grid grid-cols-4 gap-3 sm:gap-4 w-full relative items-center">
              {roadmapStages.map((stage, idx) => {
                const Icon = stage.icon;
                const boxStyle =
                  stage.tone === "crimson"
                    ? "border-[#d91e24] bg-[#1e0a0c] text-[#ff4d52] shadow-[0_0_24px_rgba(217,30,36,0.45)] hover:bg-[#d91e24] hover:text-white"
                    : stage.tone === "gold"
                      ? "border-[#f2b035] bg-[#1d1407] text-[#f5be49] shadow-[0_0_24px_rgba(242,176,53,0.42)] hover:bg-[#f2b035] hover:text-[#0a0c10]"
                      : "border-line-strong bg-surface-elevated text-fg-secondary hover:border-fg hover:text-fg";

                const dotColor =
                  idx === 0
                    ? "bg-[#d91e24]"
                    : idx === 2
                      ? "bg-[#f2b035]"
                      : "bg-fg-muted/70";

                return (
                  <div key={stage.step} className="relative flex items-center justify-center">
                    <Link
                      href={stage.href}
                      title={`${stage.step} · ${stage.title}`}
                      aria-label={`${stage.step} ${stage.title}`}
                      className={`roadmap-diamond group flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center border-[1.5px] transition-all duration-200 hover:scale-105 ${boxStyle}`}
                    >
                      <span className="roadmap-diamond-inner inline-flex items-center justify-center">
                        <Icon className="h-5 w-5 sm:h-6 sm:w-6" />
                      </span>
                    </Link>

                    {/* Connecting glowing dot between nodes */}
                    {idx < roadmapStages.length - 1 ? (
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute -right-[9px] sm:-right-[11px] top-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full ${dotColor}`}
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
