"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";
import type { Game } from "@/lib/types";
import { Button } from "@/components/ui/button";

export function TournamentFilters({ games }: { games: Game[] }) {
  const sp = useSearchParams();
  const urlQ = sp.get("q") ?? "";
  const urlGame = sp.get("game") ?? "";
  const urlMode = sp.get("mode") ?? "";
  const urlStatus = sp.get("status") ?? "";
  // Keying resets local input state cleanly whenever URL search params change (no effect setState).
  return (
    <TournamentFiltersForm
      key={`${urlQ}|${urlGame}|${urlMode}|${urlStatus}`}
      games={games}
      initialQ={urlQ}
      initialGame={urlGame}
      initialMode={urlMode}
      initialStatus={urlStatus}
    />
  );
}

function TournamentFiltersForm({
  games,
  initialQ,
  initialGame,
  initialMode,
  initialStatus,
}: {
  games: Game[];
  initialQ: string;
  initialGame: string;
  initialMode: string;
  initialStatus: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState(initialQ);
  const [game, setGame] = useState(initialGame);
  const [mode, setMode] = useState(initialMode);
  const [status, setStatus] = useState(initialStatus);

  const apply = (next?: Partial<{ q: string; game: string; mode: string; status: string }>) => {
    const params = new URLSearchParams();
    const values = {
      q: next?.q ?? q,
      game: next?.game ?? game,
      mode: next?.mode ?? mode,
      status: next?.status ?? status,
    };
    if (values.q.trim()) params.set("q", values.q.trim());
    if (values.game) params.set("game", values.game);
    if (values.mode) params.set("mode", values.mode);
    if (values.status) params.set("status", values.status);
    const qs = params.toString();
    router.push(qs ? `/tournaments?${qs}` : "/tournaments");
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
      className="chamfer-sm border brass-hairline bg-night-elevated/90 p-4 grid gap-3 md:grid-cols-[1.5fr_1fr_0.8fr_0.9fr_auto]"
    >
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brass" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search tournament or venue…"
          aria-label="Search tournaments"
          className="h-10 w-full border border-fg/40 bg-night pl-9 pr-3 text-sm text-ivory placeholder:text-ivory-muted/60"
        />
      </div>

      <select
        value={game}
        aria-label="Filter by game"
        onChange={(e) => {
          setGame(e.target.value);
          apply({ game: e.target.value });
        }}
        className="h-10 border border-fg/40 bg-night px-3 text-sm text-ivory"
      >
        <option value="">All Games</option>
        {games.map((g) => (
          <option key={g.id} value={g.slug}>
            {g.name}
          </option>
        ))}
      </select>

      <select
        value={mode}
        aria-label="Filter by mode"
        onChange={(e) => {
          setMode(e.target.value);
          apply({ mode: e.target.value });
        }}
        className="h-10 border border-fg/40 bg-night px-3 text-sm text-ivory"
      >
        <option value="">All Modes</option>
        <option value="solo">Solo</option>
        <option value="duo">Duo</option>
        <option value="squad">Squad</option>
      </select>

      <select
        value={status}
        aria-label="Filter by status"
        onChange={(e) => {
          setStatus(e.target.value);
          apply({ status: e.target.value });
        }}
        className="h-10 border border-fg/40 bg-night px-3 text-sm text-ivory"
      >
        <option value="">All Status</option>
        <option value="registration_open">Registration Open</option>
        <option value="live">Live</option>
        <option value="closed">Closed</option>
        <option value="completed">Completed</option>
        <option value="cancelled">Cancelled</option>
      </select>

      <div className="flex gap-2">
        <Button type="submit" variant="brass" size="sm" className="h-10">
          Filter
        </Button>
        {(q || game || mode || status) ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-10"
            onClick={() => {
              setQ("");
              setGame("");
              setMode("");
              setStatus("");
              router.push("/tournaments");
            }}
          >
            Reset
          </Button>
        ) : null}
      </div>
    </form>
  );
}
