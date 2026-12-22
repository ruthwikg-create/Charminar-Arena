"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Game, SeasonStanding } from "@/lib/types";
import type { LeaderboardRow } from "@/lib/scoring";

/**
 * Right-sidebar 2-tab Standings widget inspired by pubgesports.com/en home layout,
 * rendered strictly with Charminar Arena dual-mode design tokens.
 */
export function StandingsSidebar({
  seasonStandings,
  overallRows,
  games,
}: {
  seasonStandings: SeasonStanding[];
  overallRows: LeaderboardRow[];
  games: Game[];
}) {
  const [tab, setTab] = useState<"season" | "overall">("season");
  const [gameFilter, setGameFilter] = useState<string>("all");

  const filteredSeason =
    gameFilter === "all"
      ? seasonStandings
      : seasonStandings.filter((s) => s.game_id === gameFilter);

  const sortedSeason = [...filteredSeason]
    .sort((a, b) => b.season_points - a.season_points || b.wins - a.wins)
    .slice(0, 6);

  const sortedOverall = overallRows.slice(0, 6);

  return (
    <div className="panel-ds overflow-hidden">
      <div className="flex items-center justify-between border-b border-line bg-surface-stage px-5 py-3.5 text-fg-on-stage">
        <h2 className="font-display font-extrabold text-sm uppercase tracking-[0.14em] text-fg-on-stage">
          Standings
        </h2>
        <Link
          href="/leaderboards"
          className="inline-flex items-center gap-1 font-display text-[11px] font-bold uppercase tracking-[0.12em] text-brand hover:underline"
        >
          Full Table <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* 2-tab switcher */}
      <div className="grid grid-cols-2 border-b border-line bg-surface-elevated" role="tablist" aria-label="Standings mode">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "season"}
          onClick={() => setTab("season")}
          className={`py-3 font-display text-[11px] font-extrabold uppercase tracking-[0.1em] transition-colors cursor-pointer ${
            tab === "season"
              ? "bg-brand text-brand-ink"
              : "text-fg-secondary hover:bg-brand-tint hover:text-fg"
          }`}
        >
          Season Points
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "overall"}
          onClick={() => setTab("overall")}
          className={`py-3 font-display text-[11px] font-extrabold uppercase tracking-[0.1em] transition-colors cursor-pointer border-l border-line ${
            tab === "overall"
              ? "bg-brand text-brand-ink"
              : "text-fg-secondary hover:bg-brand-tint hover:text-fg"
          }`}
        >
          Overall Rank
        </button>
      </div>

      {tab === "season" && games.length > 0 ? (
        <div className="border-b border-line bg-surface-card p-3">
          <label className="sr-only" htmlFor="sidebar-game-filter">
            Filter standings by game
          </label>
          <select
            id="sidebar-game-filter"
            value={gameFilter}
            onChange={(e) => setGameFilter(e.target.value)}
            className="input-ds h-9 py-0 text-xs font-semibold"
          >
            <option value="all">All Games</option>
            {games.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <div className="divide-y divide-line">
        {tab === "season" ? (
          sortedSeason.length === 0 ? (
            <div className="p-6 text-center text-xs text-fg-muted">
              No season standings logged for this title yet.
            </div>
          ) : (
            sortedSeason.map((row, idx) => (
              <div
                key={row.id}
                className={`flex items-center justify-between gap-3 px-4 py-3 text-sm ${
                  idx === 0 ? "bg-brand-tint" : "bg-surface-card"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded font-display text-xs font-extrabold tabular-nums ${
                      idx < 3
                        ? "bg-brand text-brand-ink"
                        : "bg-surface-elevated text-fg-secondary"
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="font-semibold text-fg truncate">{row.team_name}</div>
                    <div className="text-[11px] font-mono text-fg-muted">
                      [{row.team_tag}] · {row.wins}W · {row.kills}K
                    </div>
                  </div>
                </div>
                <span className="font-display font-extrabold text-base text-brand-strong tabular-nums shrink-0">
                  {row.season_points}
                </span>
              </div>
            ))
          )
        ) : sortedOverall.length === 0 ? (
          <div className="p-6 text-center text-xs text-fg-muted">
            No overall scores recorded yet.
          </div>
        ) : (
          sortedOverall.map((row, idx) => (
            <div
              key={row.team_id}
              className={`flex items-center justify-between gap-3 px-4 py-3 text-sm ${
                idx === 0 ? "bg-brand-tint" : "bg-surface-card"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded font-display text-xs font-extrabold tabular-nums ${
                    idx < 3
                      ? "bg-brand text-brand-ink"
                      : "bg-surface-elevated text-fg-secondary"
                  }`}
                >
                  {row.rank}
                </span>
                <div className="min-w-0">
                  <div className="font-semibold text-fg truncate">{row.team_name}</div>
                  <div className="text-[11px] font-mono text-fg-muted">
                    [{row.team_tag}] · {row.wins}W · {row.kills}K
                  </div>
                </div>
              </div>
              <span className="font-display font-extrabold text-base text-brand-strong tabular-nums shrink-0">
                {row.total_points}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
