"use client";

import { useState } from "react";
import type { Game, SeasonStanding } from "@/lib/types";

export function SeasonStandingsTabs({
  standings,
  games,
}: {
  standings: SeasonStanding[];
  games: Game[];
}) {
  const seriesNames = Array.from(new Set(standings.map((s) => s.series_name)));
  const tabs: Array<{ key: string; label: string }> = [
    { key: "all", label: "All Events" },
    ...seriesNames.map((name) => ({ key: `series:${name}`, label: name })),
    ...games.map((g) => ({ key: `game:${g.id}`, label: g.short_name })),
  ];

  const [active, setActive] = useState("all");

  const filtered = standings
    .filter((row) => {
      if (active === "all") return true;
      if (active.startsWith("series:")) return row.series_name === active.slice(7);
      if (active.startsWith("game:")) return row.game_id === active.slice(5);
      return true;
    })
    .sort((a, b) => Number(b.season_points) - Number(a.season_points));

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Original sandstone pill tab track (distinct from boxy black/yellow bars) */}
        <div
          className="inline-flex flex-wrap gap-1 rounded-md border border-line bg-[#ece9e1] p-1"
          role="tablist"
          aria-label="Standings filter"
        >
          {tabs.map((tab) => {
            const isActive = active === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActive(tab.key)}
                className={`rounded px-3.5 py-2 text-[11px] font-display font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer ${
                  isActive
                    ? "bg-surface-stage text-fg-on-stage shadow-sm"
                    : "text-fg-secondary hover:bg-surface-card hover:text-fg"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-fg-muted">
          Updated from Active Standings (IST)
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-md border border-line bg-surface-card p-10 text-center text-sm text-fg-muted">
          No season points published for this tab yet.
        </div>
      ) : (
        <div className="rounded-md border border-line bg-surface-card overflow-x-auto shadow-[0_2px_10px_rgba(18,21,25,0.04)]">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="table-head-brand text-[11px] font-display font-bold uppercase tracking-[0.12em]">
              <tr>
                <th className="sticky-col-rank w-16 px-4 py-3.5">Rank</th>
                <th className="sticky-col-team px-4 py-3.5">Team</th>
                <th className="px-4 py-3.5">Event</th>
                <th className="px-4 py-3.5 text-right">MP</th>
                <th className="px-4 py-3.5 text-right">Wins</th>
                <th className="px-4 py-3.5 text-right">Kills</th>
                <th className="px-5 py-3.5 text-right text-brand">Pts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((row, idx) => (
                <tr
                  key={row.id}
                  className={
                    idx === 0
                      ? "bg-brand-tint hover:bg-[#fdeccb] transition-colors"
                      : idx % 2 === 1
                        ? "bg-surface hover:bg-surface-elevated transition-colors"
                        : "bg-surface-card hover:bg-surface-elevated transition-colors"
                  }
                >
                  <td
                    className={`sticky-col-rank w-16 px-4 py-4 font-display font-bold text-base tabular-nums ${
                      idx === 0 ? "border-l-4 border-l-brand text-brand-strong" : "text-fg"
                    }`}
                  >
                    #{idx + 1}
                  </td>
                  <td className="sticky-col-team px-4 py-4 whitespace-nowrap">
                    <span className="font-display font-bold text-base text-fg">
                      {row.team_name}
                    </span>
                    {row.team_tag ? (
                      <span className="ml-2 font-mono text-[11px] text-fg-muted">
                        [{row.team_tag}]
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-4 text-xs text-fg-secondary whitespace-nowrap">
                    {row.series_name}
                  </td>
                  <td className="px-4 py-4 text-right tabular-nums text-fg-secondary">
                    {row.matches_played}
                  </td>
                  <td className="px-4 py-4 text-right tabular-nums text-fg-secondary">
                    {row.wins}
                  </td>
                  <td className="px-4 py-4 text-right tabular-nums text-fg-secondary">
                    {row.kills}
                  </td>
                  <td className="px-5 py-4 text-right font-display font-extrabold text-xl text-fg tabular-nums">
                    {row.season_points}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
