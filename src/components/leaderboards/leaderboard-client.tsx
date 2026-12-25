"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { ArrowDownUp, Info, Trophy } from "lucide-react";
import type { LeaderboardRow, TieBreakKey } from "@/lib/scoring";

const PLAIN_LABELS: Record<TieBreakKey, string> = {
  total_points: "Total Points",
  wins: "More Wins",
  placement_points: "Higher Placement Points",
  kills: "More Kills",
  best_placement: "Best Single-Match Rank",
};

type SortCol = "total_points" | "wins" | "placement_points" | "kills" | "matches_played";

export function LeaderboardClient({
  rows,
  initialTieBreak,
  viewerTeamIds = [],
}: {
  rows: LeaderboardRow[];
  initialTieBreak: TieBreakKey[];
  viewerTeamIds?: string[];
}) {
  const viewerTeams = useMemo(() => new Set(viewerTeamIds), [viewerTeamIds]);
  const [spotlightMode, setSpotlightMode] = useState<"points" | "kills">("points");
  const [sortCol, setSortCol] = useState<SortCol>("total_points");
  const [sortDesc, setSortDesc] = useState(true);

  const spotlight = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) =>
      spotlightMode === "kills" ? b.kills - a.kills : b.total_points - a.total_points,
    );
    return copy.slice(0, 5);
  }, [rows, spotlightMode]);

  const sortedRows = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      const diff = Number(b[sortCol]) - Number(a[sortCol]);
      if (diff !== 0) return sortDesc ? diff : -diff;
      return a.rank - b.rank;
    });
    return copy;
  }, [rows, sortCol, sortDesc]);

  const toggleSort = (col: SortCol) => {
    if (sortCol === col) setSortDesc((v) => !v);
    else {
      setSortCol(col);
      setSortDesc(true);
    }
  };

  const podium = [rows[1], rows[0], rows[2]].filter((x): x is LeaderboardRow => Boolean(x));

  const tieBreakSteps = initialTieBreak
    .filter((k) => k !== "total_points")
    .map((k, idx) => `${idx + 1}. ${PLAIN_LABELS[k]}`)
    .join("  →  ");

  const sortHeader = (col: SortCol, label: string, align: "left" | "right" = "right") => (
    <th className={`px-4 py-3.5 ${align === "right" ? "text-right" : "text-left"}`}>
      <button
        type="button"
        onClick={() => toggleSort(col)}
        className={`inline-flex items-center gap-1 uppercase tracking-[0.12em] cursor-pointer hover:text-brand ${
          sortCol === col ? "text-brand" : "text-fg-on-stage"
        }`}
      >
        <span>{label}</span>
        <ArrowDownUp className="h-3 w-3" />
      </button>
    </th>
  );

  return (
    <div className="space-y-8">
      {/* Podium Reveal */}
      {podium.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-3 items-end pt-2">
          {podium.map((entry) => {
            const isFirst = entry.rank === 1;
            const isSecond = entry.rank === 2;
            return (
              <motion.div
                key={entry.team_id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: entry.rank * 0.06 }}
                className={`rounded-lg border p-6 text-center shadow-sm ${
                  isFirst
                    ? "border-brand border-t-4 border-t-brand bg-surface-stage text-white sm:py-10 order-first sm:order-none shadow-lg"
                    : isSecond
                      ? "border-line-strong border-t-4 border-t-[#6e757f] bg-surface-card text-fg sm:py-7"
                      : "border-line border-t-4 border-t-[#dc8424] bg-surface-elevated text-fg sm:py-6"
                }`}
              >
                <div className="flex justify-center mb-2">
                  <Trophy
                    className={
                      isFirst
                        ? "h-9 w-9 text-brand"
                        : isSecond
                          ? "h-6 w-6 text-fg-muted"
                          : "h-6 w-6 text-brand-strong"
                    }
                  />
                </div>
                <div
                  className={`text-[10px] font-display font-bold uppercase tracking-[0.2em] ${
                    isFirst ? "text-brand" : "text-brand-strong"
                  }`}
                >
                  Rank #{entry.rank}
                </div>
                <div className="font-display font-extrabold text-2xl mt-1">
                  {entry.team_name}
                  {viewerTeams.has(entry.team_id) ? (
                    <span
                      className={`ml-2 align-middle px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] ${
                        isFirst ? "bg-brand text-brand-ink" : "border border-brand-strong text-brand-strong"
                      }`}
                    >
                      You
                    </span>
                  ) : null}
                </div>
                <div
                  className={`font-mono text-xs ${isFirst ? "text-fg-on-stage-muted" : "text-fg-muted"}`}
                >
                  [{entry.team_tag}]
                </div>
                <div
                  className={`mt-4 font-display font-extrabold text-4xl tabular-nums leading-none ${
                    isFirst ? "text-brand" : "text-fg"
                  }`}
                >
                  {entry.total_points}
                </div>
                <div
                  className={`text-[11px] mt-1 ${isFirst ? "text-fg-on-stage-muted" : "text-fg-muted"}`}
                >
                  {entry.wins}W · {entry.kills} Kills · {entry.placement_points} Place Pts
                </div>
              </motion.div>
            );
          })}
        </div>
      ) : null}

      {/* Top-5 Spotlight */}
      {spotlight.length > 0 ? (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display font-bold text-lg text-fg">Top 5 Spotlight</h2>
            <div
              className="inline-flex gap-1 rounded-md border border-line bg-[#ece9e1] p-1"
              role="tablist"
              aria-label="Spotlight metric"
            >
              <button
                type="button"
                role="tab"
                aria-selected={spotlightMode === "points"}
                onClick={() => setSpotlightMode("points")}
                className={`rounded px-3.5 py-1.5 text-[10px] font-display font-bold uppercase tracking-[0.12em] cursor-pointer ${
                  spotlightMode === "points"
                    ? "bg-surface-stage text-fg-on-stage"
                    : "text-fg-secondary hover:bg-surface-card hover:text-fg"
                }`}
              >
                Points Top 5
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={spotlightMode === "kills"}
                onClick={() => setSpotlightMode("kills")}
                className={`rounded px-3.5 py-1.5 text-[10px] font-display font-bold uppercase tracking-[0.12em] cursor-pointer ${
                  spotlightMode === "kills"
                    ? "bg-surface-stage text-fg-on-stage"
                    : "text-fg-secondary hover:bg-surface-card hover:text-fg"
                }`}
              >
                Kills Top 5
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-3">
            {spotlight.map((s, idx) => (
              <div
                key={s.team_id}
                className={`rounded-md border p-4 space-y-1.5 ${
                  idx === 0
                    ? "border-brand border-l-4 border-l-brand bg-brand-tint text-fg"
                    : "border-line bg-surface-card text-fg"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`font-display font-bold text-base ${
                      idx === 0 ? "text-brand-strong" : "text-fg"
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <span className="font-mono text-[10px] text-fg-muted">[{s.team_tag}]</span>
                </div>
                <div className="font-display font-bold text-sm truncate">
                  {s.team_name}
                  {viewerTeams.has(s.team_id) ? (
                    <span className="ml-1.5 align-middle border border-brand-strong px-1 py-0.5 text-[9px] font-bold uppercase tracking-[0.14em] text-brand-strong">
                      You
                    </span>
                  ) : null}
                </div>
                <div className="text-xs text-fg-secondary tabular-nums">
                  {spotlightMode === "kills" ? (
                    <>
                      <strong className="text-fg text-base">{s.kills}</strong> Kills ·{" "}
                      {s.total_points} Pts
                    </>
                  ) : (
                    <>
                      <strong className="text-fg text-base">{s.total_points}</strong> Pts ·{" "}
                      {s.kills} Kills
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Full sortable standings table */}
      {rows.length === 0 ? (
        <div className="rounded-md border border-line bg-surface-card p-12 text-center text-fg-muted">
          No match scores recorded for this filter yet.
        </div>
      ) : (
        <div className="rounded-md border border-line bg-surface-card overflow-x-auto shadow-[0_2px_10px_rgba(18,21,25,0.04)]">
          <table className="w-full min-w-[660px] text-left text-sm">
            <thead className="table-head-brand text-[11px] font-display font-bold uppercase tracking-[0.12em]">
              <tr>
                <th className="sticky-col-rank w-16 px-4 py-3.5">Rank</th>
                <th className="sticky-col-team px-4 py-3.5">Team</th>
                {sortHeader("matches_played", "Matches")}
                {sortHeader("wins", "Wins")}
                {sortHeader("placement_points", "Place Pts")}
                {sortHeader("kills", "Kills")}
                {sortHeader("total_points", "Total Pts")}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {sortedRows.map((r, idx) => (
                <tr
                  key={r.team_id}
                  className={
                    r.rank === 1
                      ? "bg-brand-tint hover:bg-[#fdeccb] transition-colors"
                      : idx % 2 === 1
                        ? "bg-surface hover:bg-surface-elevated transition-colors"
                        : "bg-surface-card hover:bg-surface-elevated transition-colors"
                  }
                >
                  <td
                    className={`sticky-col-rank w-16 px-4 py-4 font-display font-bold text-base tabular-nums ${
                      r.rank === 1
                        ? "border-l-4 border-l-brand text-brand-strong"
                        : "text-fg"
                    }`}
                  >
                    #{r.rank}
                  </td>
                  <td className="sticky-col-team px-4 py-4 whitespace-nowrap">
                    <span className="font-display font-bold text-base text-fg">
                      {r.team_name}
                    </span>
                    <span className="ml-2 font-mono text-xs text-fg-muted">[{r.team_tag}]</span>
                    {viewerTeams.has(r.team_id) ? (
                      <span className="ml-2 align-middle border border-brand-strong bg-brand-tint px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-brand-strong">
                        You
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-4 text-right tabular-nums text-fg-secondary">
                    {r.matches_played}
                  </td>
                  <td className="px-4 py-4 text-right tabular-nums text-fg-secondary">{r.wins}</td>
                  <td className="px-4 py-4 text-right tabular-nums text-fg-secondary">
                    {r.placement_points}
                  </td>
                  <td className="px-4 py-4 text-right tabular-nums text-fg-secondary">{r.kills}</td>
                  <td className="px-5 py-4 text-right font-display font-extrabold text-xl text-fg tabular-nums">
                    {r.total_points}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Plain-English tie-break explanation */}
      <div className="rounded-md border border-line bg-surface-elevated flex items-start gap-2.5 px-4 py-3 text-xs text-fg-secondary">
        <Info className="h-4 w-4 shrink-0 text-brand-strong mt-0.5" aria-hidden="true" />
        <p>
          <strong className="font-display text-fg uppercase tracking-wider mr-1.5">
            How Ties Are Broken:
          </strong>
          When two teams finish with the exact same Total Points, the higher rank goes to:{" "}
          <span className="text-fg font-semibold">
            {tieBreakSteps || "1. More Wins → 2. More Kills"}
          </span>
          . (Admins set this rule per tournament.)
        </p>
      </div>
    </div>
  );
}
