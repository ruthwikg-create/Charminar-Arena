"use client";

import { motion } from "motion/react";
import { Info, Trophy } from "lucide-react";
import type { LeaderboardRow, TieBreakKey } from "@/lib/scoring";

const PLAIN_LABELS: Record<TieBreakKey, string> = {
  total_points: "Total Points",
  wins: "More Wins",
  placement_points: "Higher Placement Points",
  kills: "More Kills",
  best_placement: "Best Single-Match Rank",
};

export function LeaderboardClient({
  rows,
  initialTieBreak,
}: {
  rows: LeaderboardRow[];
  initialTieBreak: TieBreakKey[];
}) {
  const podium = [rows[1], rows[0], rows[2]].filter((x): x is LeaderboardRow => Boolean(x));

  const tieBreakSteps = initialTieBreak
    .filter((k) => k !== "total_points")
    .map((k, idx) => `${idx + 1}. ${PLAIN_LABELS[k]}`)
    .join("  →  ");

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
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: entry.rank * 0.08 }}
                className={`border p-6 text-center ${
                  isFirst
                    ? "border-brass bg-brass/12 sm:py-10 order-first sm:order-none"
                    : isSecond
                      ? "border-ivory/35 bg-night-elevated sm:py-7"
                      : "border-lac/50 bg-night-elevated sm:py-6"
                }`}
              >
                <div className="flex justify-center mb-2">
                  <Trophy
                    className={
                      isFirst
                        ? "h-8 w-8 text-brass"
                        : isSecond
                          ? "h-6 w-6 text-ivory"
                          : "h-6 w-6 text-lac-bright"
                    }
                  />
                </div>
                <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-brass">
                  Rank #{entry.rank}
                </div>
                <div className="font-display font-black text-2xl text-ivory mt-1">
                  {entry.team_name}
                </div>
                <div className="font-mono text-xs text-ivory-muted">[{entry.team_tag}]</div>
                <div className="mt-4 font-display font-black text-4xl text-ivory tabular-nums leading-none">
                  {entry.total_points}
                </div>
                <div className="text-[11px] text-ivory-muted mt-1">
                  {entry.wins}W · {entry.kills} Kills · {entry.placement_points} Place Pts
                </div>
              </motion.div>
            );
          })}
        </div>
      ) : null}

      {/* Full standings table */}
      {rows.length === 0 ? (
        <div className="border brass-hairline bg-night-elevated p-12 text-center text-ivory-muted">
          No match scores recorded for this filter yet.
        </div>
      ) : (
        <div className="overflow-x-auto border brass-hairline bg-night-elevated">
          <table className="w-full text-left text-sm">
            <thead className="border-b brass-hairline text-[10px] font-bold uppercase tracking-[0.22em] text-ivory-muted">
              <tr>
                <th className="px-5 py-3.5">Rank</th>
                <th className="px-5 py-3.5">Team</th>
                <th className="px-5 py-3.5">Matches</th>
                <th className="px-5 py-3.5">Wins</th>
                <th className="px-5 py-3.5">Placement Pts</th>
                <th className="px-5 py-3.5">Kills</th>
                <th className="px-5 py-3.5 text-right">Total Pts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {rows.map((r) => (
                <tr key={r.team_id} className="hover:bg-white/[0.03] transition-colors">
                  <td className="px-5 py-4 font-display font-black text-xl text-brass">
                    #{r.rank}
                  </td>
                  <td className="px-5 py-4">
                    <span className="font-display font-extrabold text-lg text-ivory">
                      {r.team_name}
                    </span>
                    <span className="ml-2 font-mono text-xs text-ivory-muted">[{r.team_tag}]</span>
                  </td>
                  <td className="px-5 py-4 tabular-nums text-ivory-muted">{r.matches_played}</td>
                  <td className="px-5 py-4 tabular-nums text-ivory-muted">{r.wins}</td>
                  <td className="px-5 py-4 tabular-nums text-ivory-muted">{r.placement_points}</td>
                  <td className="px-5 py-4 tabular-nums text-ivory-muted">{r.kills}</td>
                  <td className="px-5 py-4 text-right font-display font-black text-2xl text-ivory tabular-nums">
                    {r.total_points}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Simple plain-English explanation (replaces confusing arrow editor) */}
      <div className="flex items-start gap-2.5 border brass-hairline bg-night-elevated/70 px-4 py-3 text-xs text-ivory-muted">
        <Info className="h-4 w-4 shrink-0 text-brass mt-0.5" aria-hidden="true" />
        <p>
          <strong className="text-ivory uppercase tracking-wider mr-1.5">
            How Ties Are Broken:
          </strong>
          When two teams finish with the exact same Total Points, the higher rank goes to:{" "}
          <span className="text-ivory">{tieBreakSteps || "1. More Wins → 2. More Kills"}</span>.
          (Admins set this rule per tournament.)
        </p>
      </div>
    </div>
  );
}
