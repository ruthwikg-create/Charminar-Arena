"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { safeFetchJson } from "@/components/admin/admin-http";

interface ReportsPayload {
  tournaments: { total: number; byStatus: Record<string, number> };
  players: { total: number; suspended: number; banned: number };
  teams: { total: number; suspended: number };
  registrations: { total: number; byStatus: Record<string, number> };
  matches: { total: number; roomsReleased: number; byStatus: Record<string, number> };
  emails: { total: number; byStatus: Record<string, number>; needsMigration?: boolean };
  audit: { total: number; sensitive: number };
}

export function ReportsPanel({
  canExport,
  tournaments,
}: {
  canExport: boolean;
  tournaments: Array<{ id: string; label: string }>;
}) {
  const [data, setData] = useState<ReportsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exportTournamentId, setExportTournamentId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await safeFetchJson<{ data?: ReportsPayload }>("/api/admin/reports");
    if (!res.ok) setError(res.error ?? "Failed to load reports.");
    else setData(res.data?.data ?? null);
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    void safeFetchJson<{ data?: ReportsPayload }>("/api/admin/reports").then((res) => {
      if (!active) return;
      if (!res.ok) setError(res.error ?? "Failed to load reports.");
      else setData(res.data?.data ?? null);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const exportUrl = (type: "players" | "registrations" | "results") => {
    const params = new URLSearchParams({ type });
    if (exportTournamentId && type !== "players") params.set("tournament_id", exportTournamentId);
    return `/api/admin/export?${params.toString()}`;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg text-ivory">Operations Reports &amp; CSV Exports</h2>
        <Button size="sm" variant="outline" onClick={() => void load()}>
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </Button>
      </div>

      {error ? (
        <div className="border border-danger bg-danger-bg px-4 py-3 text-sm text-danger">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="h-36 panel-ds animate-pulse" />
      ) : data ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="panel-ds p-4 space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-brass">
              Tournaments
            </div>
            <div className="font-display text-2xl text-ivory">{data.tournaments.total}</div>
            <div className="text-[11px] text-ivory-muted">
              Open: {data.tournaments.byStatus.registration_open ?? 0} · Live:{" "}
              {data.tournaments.byStatus.live ?? 0}
            </div>
          </div>
          <div className="panel-ds p-4 space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-brass">Players</div>
            <div className="font-display text-2xl text-ivory">{data.players.total}</div>
            <div className="text-[11px] text-ivory-muted">
              Suspended: {data.players.suspended} · Banned: {data.players.banned}
            </div>
          </div>
          <div className="panel-ds p-4 space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-brass">
              Registrations
            </div>
            <div className="font-display text-2xl text-ivory">{data.registrations.total}</div>
            <div className="text-[11px] text-ivory-muted">
              Approved: {data.registrations.byStatus.approved ?? 0} · Pending:{" "}
              {data.registrations.byStatus.pending ?? 0}
            </div>
          </div>
          <div className="panel-ds p-4 space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-brass">
              Emails &amp; Rooms
            </div>
            <div className="font-display text-2xl text-ivory">{data.matches.roomsReleased}</div>
            <div className="text-[11px] text-ivory-muted">
              Rooms released · Sent emails: {data.emails.byStatus.sent ?? 0} · Failed:{" "}
              {data.emails.byStatus.failed ?? 0}
            </div>
          </div>
        </div>
      ) : null}

      {canExport ? (
        <div className="panel-ds p-5 space-y-3">
          <div className="font-display text-base text-ivory">Download Safe CSV Exports</div>
          <p className="text-xs text-ivory-muted">
            Formula characters are neutralized automatically to protect spreadsheet users. Every
            export is audit logged.
          </p>
          <select
            value={exportTournamentId}
            onChange={(e) => setExportTournamentId(e.target.value)}
            className="input-ds h-10 max-w-sm py-0"
          >
            <option value="">All Tournaments</option>
            {tournaments.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
          <div className="flex flex-wrap gap-2">
            <a
              href={exportUrl("players")}
              className="inline-flex h-9 items-center gap-1.5 border border-fg bg-night px-3 text-xs font-bold uppercase tracking-wider text-ivory hover:border-brass"
            >
              <Download className="h-3.5 w-3.5 text-brass" /> Export Players CSV
            </a>
            <a
              href={exportUrl("registrations")}
              className="inline-flex h-9 items-center gap-1.5 border border-fg bg-night px-3 text-xs font-bold uppercase tracking-wider text-ivory hover:border-brass"
            >
              <Download className="h-3.5 w-3.5 text-brass" /> Export Registrations CSV
            </a>
            <a
              href={exportUrl("results")}
              className="inline-flex h-9 items-center gap-1.5 border border-teal bg-success-bg px-3 text-xs font-bold uppercase tracking-wider text-teal-bright hover:bg-teal hover:text-on-solid"
            >
              <Download className="h-3.5 w-3.5" /> Export Results CSV
            </a>
          </div>
        </div>
      ) : null}
    </div>
  );
}
