"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { ArrowDown, ArrowUp, Trophy } from "lucide-react";
import type { LeaderboardRow, TieBreakKey } from "@/lib/scoring";

const LABELS: Record<TieBreakKey, string> = {
  total_points: "Total Pts",
  wins: "Wins",
  placement_points: "Placement Pts",
  kills: "Kills",
  best_placement: "Best Place",
};

export function LeaderboardClient({
  rows: initialRows,
  initialTieBreak,
}: {
  rows: LeaderboardRow[];
  initialTieBreak: TieBreakKey[];
}) {
  const [order, setOrder] = useState<TieBreakKey[]>(initialTieBreak);

  const sorted = [...initialRows]
    .sort((a, b) => {
      for (const k of order) {
        if (k === "best_placement") {
          if (a.best_placement !== b.best_placement) return a.best_placement - b.best_placement;
        } else {
          const diff = b[k] - a[k];
          if (diff !== 0) return diff;
        }
      }
      return a.team_name.localeCompare(b.team_name);
    })
    .map((r, i) => ({ ...r, rank: i + 1 }));

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= order.length) return;
    setOrder((prev) => {
      const next = [...prev];
      const temp = next[idx]!;
      next[idx] = next[target]!;
      next[target] = temp;
      return next;
    });
  };

  const podium = [sorted[1], sorted[0], sorted[2]].filter((x): x is LeaderboardRow => Boolean(x));

  return (
    <div className="space-y-10">
      {/* Podium Reveal */}
      {podium.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-3 items-end pt-4">
          {podium.map((entry) => {
            const isFirst = entry.rank === 1;
            const isSecond = entry.rank === 2;
            return (
              <motion.div
                key={entry.team_id}
                initial={{ opacity: 0, y: 26 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: entry.rank * 0.1 }}
                className={`chamfer border p-6 text-center ${
                  isFirst
                    ? "border-brass bg-brass/15 sm:py-10 order-first sm:order-none"
                    : isSecond
                      ? "border-ivory/40 bg-night-elevated/90 sm:py-7"
                      : "border-lac/50 bg-night-elevated/85 sm:py-6"
                }`}
              >
                <div className="flex justify-center mb-2">
                  <Trophy
                    className={
                      isFirst
                        ? "h-8 w-8 text-brass"
                        : isSecond
                          ? "h-6 w-6 text-ivory"
                          : "h-6 w-6 text-[#ff8796]"
                    }
                  />
                </div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brass">
                  Rank #{entry.rank}
                </div>
                <div className="font-display text-lg sm:text-xl text-ivory mt-1">
                  {entry.team_name}
                </div>
                <div className="text-xs text-ivory-muted">[{entry.team_tag}]</div>
                <div className="mt-4 font-display text-3xl text-ivory tabular-nums">
                  {entry.total_points}
                </div>
                <div className="text-[11px] text-ivory-muted">
                  {entry.wins}W · {entry.kills} Kills · {entry.placement_points} Place Pts
                </div>
              </motion.div>
            );
          })}
        </div>
      ) : null}

      {/* Editable tie-break order preview */}
      <div className="chamfer-sm border brass-hairline bg-night-elevated/88 p-4 space-y-2.5">
        <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brass">
          Tie-Break Priority (Preview Order)
        </div>
        <div className="flex flex-wrap gap-2">
          {order.map((key, idx) => (
            <div
              key={key}
              className="inline-flex items-center gap-1.5 border border-brass/35 bg-night px-2.5 py-1 text-xs text-ivory"
            >
              <span className="text-brass font-mono">{idx + 1}.</span>
              <span>{LABELS[key]}</span>
              <button
                type="button"
                onClick={() => move(idx, -1)}
                disabled={idx === 0}
                aria-label={`Move ${LABELS[key]} up`}
                className="p-0.5 text-ivory-muted hover:text-ivory disabled:opacity-30 cursor-pointer"
              >
                <ArrowUp className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => move(idx, 1)}
                disabled={idx === order.length - 1}
                aria-label={`Move ${LABELS[key]} down`}
                className="p-0.5 text-ivory-muted hover:text-ivory disabled:opacity-30 cursor-pointer"
              >
                <ArrowDown className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Full standings table */}
      {sorted.length === 0 ? (
        <div className="border brass-hairline bg-night-elevated/80 p-12 text-center text-ivory-muted">
          No match scores recorded for this filter yet.
        </div>
      ) : (
        <div className="overflow-x-auto border brass-hairline bg-night-elevated/92">
          <table className="w-full text-left text-sm">
            <thead className="border-b brass-hairline text-[11px] uppercase tracking-[0.18em] text-brass">
              <tr>
                <th className="px-4 py-3">Rank</th>
                <th className="px-4 py-3">Team</th>
                <th className="px-4 py-3">MP</th>
                <th className="px-4 py-3">Wins</th>
                <th className="px-4 py-3">Placement Pts</th>
                <th className="px-4 py-3">Kills</th>
                <th className="px-4 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {sorted.map((r) => (
                <tr key={r.team_id} className="hover:bg-white/[0.03]">
                  <td className="px-4 py-3.5 font-display text-brass">#{r.rank}</td>
                  <td className="px-4 py-3.5">
                    <span className="font-semibold text-ivory">{r.team_name}</span>
                    <span className="ml-2 text-xs text-ivory-muted">[{r.team_tag}]</span>
                  </td>
                  <td className="px-4 py-3.5 tabular-nums text-ivory-muted">{r.matches_played}</td>
                  <td className="px-4 py-3.5 tabular-nums text-ivory-muted">{r.wins}</td>
                  <td className="px-4 py-3.5 tabular-nums text-ivory-muted">
                    {r.placement_points}
                  </td>
                  <td className="px-4 py-3.5 tabular-nums text-ivory-muted">{r.kills}</td>
                  <td className="px-4 py-3.5 text-right font-display text-ivory tabular-nums">
                    {r.total_points}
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
