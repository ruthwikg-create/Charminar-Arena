"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import type { Match, Tournament } from "@/lib/types";
import { formatIST } from "@/lib/utils";

interface ScoreJoinRow {
  id: string;
  tournament_id: string;
  match_id: string;
  placement: number;
  kills: number;
  placement_points: number;
  total_points: number;
  team?: { id: string; name: string; tag: string } | null;
  match?: { id: string; title: string; stage: string; map_name: string | null } | null;
}

export function LatestResultsPanel({
  tournaments,
  matches,
  scores,
}: {
  tournaments: Tournament[];
  matches: Match[];
  scores: ScoreJoinRow[];
}) {
  const defaultTournamentId = useMemo(() => {
    const withScores = new Set(scores.map((s) => s.tournament_id));
    return tournaments.find((t) => withScores.has(t.id))?.id ?? tournaments[0]?.id ?? "";
  }, [tournaments, scores]);

  const [tournamentId, setTournamentId] = useState<string>(defaultTournamentId);
  const [stage, setStage] = useState<string>("all");
  const [matchId, setMatchId] = useState<string>("all");
  const [expandedMatchId, setExpandedMatchId] = useState<string | null>(null);

  const tMatches = useMemo(
    () => matches.filter((m) => m.tournament_id === tournamentId),
    [matches, tournamentId],
  );
  const stages = useMemo(
    () => Array.from(new Set(tMatches.map((m) => m.stage))),
    [tMatches],
  );
  const filteredMatches = useMemo(
    () => (stage === "all" ? tMatches : tMatches.filter((m) => m.stage === stage)),
    [tMatches, stage],
  );

  const groupedMatchCards = useMemo(() => {
    const allowedMatchIds =
      matchId !== "all"
        ? new Set([matchId])
        : new Set(filteredMatches.map((m) => m.id));

    if (allowedMatchIds.size === 0) return [];

    const byMatch = new Map<string, ScoreJoinRow[]>();
    for (const s of scores) {
      if (s.tournament_id !== tournamentId) continue;
      if (!allowedMatchIds.has(s.match_id)) continue;
      const list = byMatch.get(s.match_id) ?? [];
      list.push(s);
      byMatch.set(s.match_id, list);
    }

    return [...byMatch.entries()].map(([mId, rows]) => {
      const sorted = [...rows].sort(
        (a, b) => Number(b.total_points) - Number(a.total_points) || a.placement - b.placement,
      );
      const matchMeta = matches.find((m) => m.id === mId) ?? null;
      return {
        matchId: mId,
        title: matchMeta?.title ?? sorted[0]?.match?.title ?? "Match Result",
        stage: matchMeta?.stage ?? sorted[0]?.match?.stage ?? "Match",
        mapName: matchMeta?.map_name ?? sorted[0]?.match?.map_name ?? null,
        startsAt: matchMeta?.starts_at ?? null,
        rows: sorted,
      };
    });
  }, [scores, tournamentId, filteredMatches, matchId, matches]);

  return (
    <div className="space-y-4">
      <div className="rounded-md border border-line bg-surface-elevated grid gap-3 md:grid-cols-3 p-4">
        <label className="space-y-1">
          <span className="text-[10px] font-display font-bold uppercase tracking-[0.18em] text-fg-secondary">
            Tournament
          </span>
          <select
            value={tournamentId}
            aria-label="Select tournament for match results"
            onChange={(e) => {
              setTournamentId(e.target.value);
              setStage("all");
              setMatchId("all");
              setExpandedMatchId(null);
            }}
            className="input-ds h-10 py-0"
          >
            {tournaments.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="text-[10px] font-display font-bold uppercase tracking-[0.18em] text-fg-secondary">
            Stage
          </span>
          <select
            value={stage}
            aria-label="Select stage for match results"
            onChange={(e) => {
              setStage(e.target.value);
              setMatchId("all");
              setExpandedMatchId(null);
            }}
            className="input-ds h-10 py-0"
          >
            <option value="all">All Stages</option>
            {stages.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="text-[10px] font-display font-bold uppercase tracking-[0.18em] text-fg-secondary">
            Match
          </span>
          <select
            value={matchId}
            aria-label="Select match for match results"
            onChange={(e) => setMatchId(e.target.value)}
            className="input-ds h-10 py-0"
          >
            <option value="all">All Matches</option>
            {filteredMatches.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
                {m.map_name ? ` (${m.map_name})` : ""}
              </option>
            ))}
          </select>
        </label>
      </div>

      {groupedMatchCards.length === 0 ? (
        <div className="rounded-md border border-line bg-surface-card p-12 text-center space-y-1.5">
          <div className="font-display text-xl text-fg">No Match Results Recorded</div>
          <p className="text-xs text-fg-muted">
            Scores for this tournament, stage, and match will appear once published by admins.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {groupedMatchCards.map((card, idx) => {
            const isExpanded = expandedMatchId !== null ? expandedMatchId === card.matchId : idx === 0;
            return (
              <div
                key={card.matchId}
                className="rounded-md border border-line bg-surface-card overflow-hidden shadow-[0_2px_10px_rgba(18,21,25,0.04)]"
              >
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => setExpandedMatchId(isExpanded ? "__none__" : card.matchId)}
                  className="flex w-full flex-col gap-3 p-4 text-left hover:bg-surface sm:flex-row sm:items-center sm:justify-between cursor-pointer"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-display font-bold uppercase tracking-[0.14em]">
                      <span className="rounded-sm bg-surface-stage text-fg-on-stage px-2 py-0.5">
                        {card.stage}
                      </span>
                      {card.mapName ? <span className="text-[#166534]">· {card.mapName}</span> : null}
                      {card.startsAt ? (
                        <span className="text-fg-muted">· {formatIST(card.startsAt)}</span>
                      ) : null}
                    </div>
                    <div className="font-display font-bold text-lg text-fg">{card.title}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {card.rows.slice(0, 3).map((r, rIdx) => (
                      <span
                        key={r.id}
                        className={`rounded-sm border px-2 py-1 font-mono text-[10px] ${
                          rIdx === 0
                            ? "border-brand bg-brand-tint text-brand-strong font-bold"
                            : "border-line bg-surface-elevated text-fg"
                        }`}
                      >
                        #{rIdx + 1} {r.team?.tag || r.team?.name || "Team"} · {r.total_points}
                      </span>
                    ))}
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4 text-brand-strong ml-1" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-brand-strong ml-1" />
                    )}
                  </div>
                </button>

                {isExpanded ? (
                  <div className="border-t border-line overflow-x-auto">
                    <table className="w-full min-w-[540px] text-left text-sm">
                      <thead className="table-head-brand text-[10px] font-display font-bold uppercase tracking-[0.14em]">
                        <tr>
                          <th className="sticky-col-rank w-16 px-4 py-3">Rank</th>
                          <th className="sticky-col-team px-4 py-3">Team</th>
                          <th className="px-4 py-3 text-right">Placement Pts</th>
                          <th className="px-4 py-3 text-right">Kills</th>
                          <th className="px-5 py-3 text-right text-brand">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {card.rows.map((s, sIdx) => (
                          <tr
                            key={s.id}
                            className={
                              sIdx === 0
                                ? "bg-brand-tint"
                                : sIdx % 2 === 1
                                  ? "bg-surface"
                                  : "bg-surface-card"
                            }
                          >
                            <td
                              className={`sticky-col-rank w-16 px-4 py-3 font-display font-bold text-base tabular-nums ${
                                sIdx === 0
                                  ? "border-l-4 border-l-brand text-brand-strong"
                                  : "text-fg"
                              }`}
                            >
                              #{sIdx + 1}
                            </td>
                            <td className="sticky-col-team px-4 py-3 whitespace-nowrap">
                              <span className="font-display font-bold text-sm text-fg">
                                {s.team?.name ?? "Unknown"}
                              </span>
                              {s.team?.tag ? (
                                <span className="ml-2 font-mono text-[11px] text-fg-muted">
                                  [{s.team.tag}]
                                </span>
                              ) : null}
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums text-fg-secondary">
                              {s.placement_points}
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums text-fg-secondary">
                              {s.kills}
                            </td>
                            <td className="px-5 py-3 text-right font-display font-extrabold text-lg text-fg tabular-nums">
                              {s.total_points}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
