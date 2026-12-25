"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Play, Search, Trophy, Users, X } from "lucide-react";
import type { Match } from "@/lib/types";
import { formatIST } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/arch-frame";

interface ScoreJoinRow {
  id: string;
  tournament_id: string;
  match_id: string;
  placement: number;
  kills: number;
  placement_points: number;
  total_points: number;
  team?: { id: string; name: string; tag: string } | null;
}

interface PublicParticipant {
  id: string;
  team_name: string;
  status: string;
}

export function ScheduleClient({
  matches,
  scoresByMatch,
  participantsByTournament,
  vodByTournament,
}: {
  matches: Match[];
  scoresByMatch: Record<string, ScoreJoinRow[]>;
  participantsByTournament: Record<string, PublicParticipant[]>;
  vodByTournament: Record<string, string>;
}) {
  const [statusFilter, setStatusFilter] = useState<"all" | "live" | "scheduled" | "completed">(
    "all",
  );
  const [monthFilter, setMonthFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [resultMatch, setResultMatch] = useState<Match | null>(null);
  const [teamsMatch, setTeamsMatch] = useState<Match | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setResultMatch(null);
        setTeamsMatch(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const months = useMemo(() => {
    const set = new Set<string>();
    for (const m of matches) {
      const d = new Date(m.starts_at);
      if (!Number.isNaN(d.getTime())) {
        const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
        set.add(key);
      }
    }
    return [...set].sort();
  }, [matches]);

  const filtered = useMemo(() => {
    return matches.filter((m) => {
      if (statusFilter !== "all" && m.status !== statusFilter) return false;
      if (monthFilter !== "all") {
        const d = new Date(m.starts_at);
        const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
        if (key !== monthFilter) return false;
      }
      if (query.trim()) {
        const q = query.toLowerCase();
        if (
          !m.title.toLowerCase().includes(q) &&
          !(m.tournament?.title ?? "").toLowerCase().includes(q) &&
          !(m.map_name ?? "").toLowerCase().includes(q) &&
          !m.stage.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [matches, statusFilter, monthFilter, query]);

  const groupedByDay = useMemo(() => {
    const map = new Map<string, Match[]>();
    for (const m of filtered) {
      const dayLabel = formatIST(m.starts_at, {
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: undefined,
        minute: undefined,
      }).replace(" IST", "");
      const arr = map.get(dayLabel) ?? [];
      arr.push(m);
      map.set(dayLabel, arr);
    }
    return [...map.entries()];
  }, [filtered]);

  const formatMonthLabel = (ym: string) => {
    const [y, mo] = ym.split("-");
    const d = new Date(Date.UTC(Number(y), Number(mo) - 1, 1));
    return d.toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });
  };

  return (
    <div className="space-y-6">
      <div className="rounded-md border border-line bg-surface-elevated p-4 space-y-4">
        <div
          className="inline-flex flex-wrap gap-1 rounded-md border border-line bg-[#ece9e1] p-1"
          role="tablist"
          aria-label="Schedule status"
        >
          {(
            [
              ["all", "All Matches"],
              ["live", "Live Now"],
              ["scheduled", "Upcoming"],
              ["completed", "Completed"],
            ] as const
          ).map(([key, label]) => {
            const isActive = statusFilter === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setStatusFilter(key)}
                className={`rounded px-3.5 py-2 text-[11px] font-display font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer ${
                  isActive
                    ? "bg-surface-stage text-fg-on-stage shadow-sm"
                    : "text-fg-secondary hover:bg-surface-card hover:text-fg"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <select
            value={monthFilter}
            aria-label="Filter schedule by month"
            onChange={(e) => setMonthFilter(e.target.value)}
            className="input-ds h-10 py-0"
          >
            <option value="all">All Months</option>
            {months.map((ym) => (
              <option key={ym} value={ym}>
                {formatMonthLabel(ym)}
              </option>
            ))}
          </select>

          <label className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-fg-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search match, tournament, stage, or map..."
              aria-label="Search schedule"
              className="input-ds h-10 pl-9 py-0"
            />
          </label>
        </div>
      </div>

      {groupedByDay.length === 0 ? (
        <div className="rounded-md border border-line bg-surface-card p-12 text-center text-sm text-fg-muted">
          No matches match the current filter.
        </div>
      ) : (
        <div className="space-y-8">
          {groupedByDay.map(([day, items]) => (
            <section key={day} className="space-y-3">
              <div className="flex items-center gap-2.5 border-b border-line pb-2">
                <span className="h-2.5 w-2.5 rotate-45 bg-brand" />
                <h2 className="font-display font-bold text-lg text-fg">{day}</h2>
              </div>

              <div className="rounded-md border border-line bg-surface-card divide-y divide-line overflow-hidden shadow-[0_2px_10px_rgba(18,21,25,0.03)]">
                {items.map((m) => {
                  const hasScores = (scoresByMatch[m.id]?.length ?? 0) > 0;
                  const hasTeams = (participantsByTournament[m.tournament_id]?.length ?? 0) > 0;
                  const vodVideoId = vodByTournament[m.tournament_id];
                  return (
                    <div
                      key={m.id}
                      className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between hover:bg-surface transition-colors"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[10px] font-display font-bold uppercase tracking-[0.14em]">
                          <span className="rounded-sm bg-surface-stage text-fg-on-stage px-2 py-0.5">
                            {m.stage}
                          </span>
                          {m.map_name ? (
                            <span className="text-[#166534]">· {m.map_name}</span>
                          ) : null}
                          <span className="text-fg-muted">· {m.mode.toUpperCase()}</span>
                          <span className="text-fg-muted">· {formatIST(m.starts_at)}</span>
                        </div>
                        <div className="font-display font-bold text-lg text-fg">
                          {m.title}
                        </div>
                        {m.tournament ? (
                          <Link
                            href={`/tournaments/${m.tournament.slug}`}
                            className="text-xs font-semibold text-brand-strong hover:underline"
                          >
                            {m.tournament.title}
                          </Link>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <StatusBadge status={m.status} />
                        {vodVideoId ? (
                          <Link
                            href={`/media?v=${encodeURIComponent(vodVideoId)}`}
                            className="inline-flex items-center gap-1 rounded-sm border border-danger bg-danger px-3 py-1.5 text-[10px] font-display font-bold uppercase tracking-[0.12em] text-on-solid hover:bg-surface-stage hover:text-fg-on-stage hover:border-fg"
                          >
                            <Play className="h-3 w-3 fill-current" /> VOD
                          </Link>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => setResultMatch(m)}
                          className={`inline-flex items-center gap-1 rounded-sm border px-3 py-1.5 text-[10px] font-display font-bold uppercase tracking-[0.12em] cursor-pointer ${
                            hasScores
                              ? "border-[#dc8424] bg-brand text-brand-ink hover:bg-surface-stage hover:text-fg-on-stage hover:border-fg"
                              : "border-line-strong bg-surface-card text-fg-muted hover:border-brand hover:text-fg"
                          }`}
                        >
                          <Trophy className="h-3 w-3" /> Result
                        </button>
                        <button
                          type="button"
                          onClick={() => setTeamsMatch(m)}
                          className={`inline-flex items-center gap-1 rounded-sm border px-3 py-1.5 text-[10px] font-display font-bold uppercase tracking-[0.12em] cursor-pointer ${
                            hasTeams
                              ? "border-fg bg-surface-stage text-[#faf9f5] hover:bg-brand hover:text-brand-ink hover:border-[#dc8424]"
                              : "border-line-strong bg-surface-card text-fg-muted hover:border-brand hover:text-fg"
                          }`}
                        >
                          <Users className="h-3 w-3" /> Teams
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Result Modal */}
      {resultMatch ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Results for ${resultMatch.title}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-ad/80 p-4"
          onClick={() => setResultMatch(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-md border border-line bg-surface-card text-fg shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b-2 border-brand bg-surface-stage px-5 py-4 gap-3 text-white">
              <div>
                <div className="text-[10px] font-display font-bold uppercase tracking-[0.18em] text-brand">
                  Match Result
                </div>
                <h3 className="font-display font-bold text-xl text-white">{resultMatch.title}</h3>
              </div>
              <button
                type="button"
                aria-label="Close result modal"
                onClick={() => setResultMatch(null)}
                className="rounded-md border border-white/25 p-2 text-white hover:bg-brand hover:text-brand-ink hover:border-brand cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {(scoresByMatch[resultMatch.id]?.length ?? 0) === 0 ? (
              <p className="p-8 text-center text-sm text-fg-muted">
                No scores published for this match yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="table-head-brand text-[10px] font-display font-bold uppercase tracking-[0.14em]">
                    <tr>
                      <th className="px-4 py-3">Rank</th>
                      <th className="px-4 py-3">Team</th>
                      <th className="px-4 py-3 text-right">Place Pts</th>
                      <th className="px-4 py-3 text-right">Kills</th>
                      <th className="px-4 py-3 text-right text-brand">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {scoresByMatch[resultMatch.id]!.map((s, idx) => (
                      <tr key={s.id} className={idx === 0 ? "bg-brand-tint" : "bg-surface-card"}>
                        <td className="px-4 py-3 font-display font-bold text-fg tabular-nums">
                          #{idx + 1}
                        </td>
                        <td className="px-4 py-3 text-fg font-semibold">
                          {s.team?.name ?? "Unknown"}{" "}
                          {s.team?.tag ? (
                            <span className="font-mono text-xs text-fg-muted">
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
                        <td className="px-4 py-3 text-right font-display font-bold text-fg tabular-nums">
                          {s.total_points}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* Participating Teams Modal */}
      {teamsMatch ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Participating teams for ${teamsMatch.title}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-ad/80 p-4"
          onClick={() => setTeamsMatch(null)}
        >
          <div
            className="w-full max-w-xl max-h-[85vh] overflow-y-auto rounded-md border border-line bg-surface-card text-fg shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b-2 border-brand bg-surface-stage px-5 py-4 gap-3 text-white">
              <div>
                <div className="text-[10px] font-display font-bold uppercase tracking-[0.18em] text-brand">
                  Participating Teams
                </div>
                <h3 className="font-display font-bold text-xl text-white">{teamsMatch.title}</h3>
              </div>
              <button
                type="button"
                aria-label="Close teams modal"
                onClick={() => setTeamsMatch(null)}
                className="rounded-md border border-white/25 p-2 text-white hover:bg-brand hover:text-brand-ink hover:border-brand cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {(participantsByTournament[teamsMatch.tournament_id]?.length ?? 0) === 0 ? (
              <p className="p-8 text-center text-sm text-fg-muted">
                Approved participating squads will appear here after registration lock.
              </p>
            ) : (
              <div className="grid sm:grid-cols-2 gap-2.5 p-5">
                {participantsByTournament[teamsMatch.tournament_id]!.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-md border border-line bg-surface px-3.5 py-2.5 text-sm"
                  >
                    <span className="font-semibold text-fg truncate">{p.team_name}</span>
                    <StatusBadge status={p.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
