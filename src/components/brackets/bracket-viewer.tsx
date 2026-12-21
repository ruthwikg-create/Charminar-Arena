"use client";

import { useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import type { Match } from "@/lib/types";
import { StatusBadge } from "@/components/ui/arch-frame";

/** Zoom-and-pan friendly single-elimination bracket viewer (works smoothly on phones). */
export function BracketViewer({ matches }: { matches: Match[] }) {
  const [zoom, setZoom] = useState(1);

  const rounds = new Map<number, Match[]>();
  for (const m of matches) {
    const arr = rounds.get(m.round_number) ?? [];
    arr.push(m);
    rounds.set(m.round_number, arr);
  }
  const orderedRounds = [...rounds.entries()].sort((a, b) => a[0] - b[0]);

  if (orderedRounds.length === 0) {
    return (
      <div className="border brass-hairline bg-night-elevated/80 p-12 text-center text-ivory-muted">
        No bracket matches have been seeded for this tournament yet.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-ivory-muted">
          Pinch, scroll horizontally, or use zoom controls on smaller screens.
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out bracket"
            className="border border-brass/40 p-1.5 text-ivory hover:border-brass cursor-pointer"
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="text-xs font-mono text-brass w-12 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in bracket"
            className="border border-brass/40 p-1.5 text-ivory hover:border-brass cursor-pointer"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            aria-label="Reset bracket zoom"
            className="border border-brass/40 p-1.5 text-ivory hover:border-brass cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="overflow-auto border brass-hairline bg-night-elevated/85 p-6">
        <div
          className="flex gap-10 origin-top-left transition-transform duration-150 min-w-max"
          style={{ transform: `scale(${zoom})` }}
        >
          {orderedRounds.map(([roundNum, roundMatches]) => (
            <div key={roundNum} className="flex flex-col justify-around gap-6 min-w-[260px]">
              <div className="border-b brass-hairline pb-2 text-xs font-semibold uppercase tracking-[0.2em] text-brass">
                {roundMatches[0]?.stage ?? `Round ${roundNum}`}
              </div>
              {roundMatches.map((m) => {
                const aWon = m.winner_team_id && m.winner_team_id === m.team_a_id;
                const bWon = m.winner_team_id && m.winner_team_id === m.team_b_id;
                return (
                  <div
                    key={m.id}
                    className="chamfer-sm border brass-hairline bg-night/95 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-ivory-muted">
                      <span>{m.title}</span>
                      <StatusBadge status={m.status} />
                    </div>
                    <div
                      className={`flex items-center justify-between px-2.5 py-2 text-sm border ${
                        aWon
                          ? "border-teal/60 bg-teal/15 text-ivory font-semibold"
                          : "border-white/10 text-ivory/85"
                      }`}
                    >
                      <span className="truncate">{m.team_a?.name ?? "TBD"}</span>
                      <span className="font-mono text-brass ml-2">
                        {m.team_a_score ?? "—"}
                      </span>
                    </div>
                    <div
                      className={`flex items-center justify-between px-2.5 py-2 text-sm border ${
                        bWon
                          ? "border-teal/60 bg-teal/15 text-ivory font-semibold"
                          : "border-white/10 text-ivory/85"
                      }`}
                    >
                      <span className="truncate">{m.team_b?.name ?? "TBD"}</span>
                      <span className="font-mono text-brass ml-2">
                        {m.team_b_score ?? "—"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
