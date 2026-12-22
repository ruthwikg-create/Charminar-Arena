"use client";

import { useState, type ReactNode } from "react";

type TabKey = "overview" | "matches" | "standings" | "teams";

export function TournamentTabs({
  overview,
  matches,
  standings,
  teams,
  matchCount,
  teamCount,
}: {
  overview: ReactNode;
  matches: ReactNode;
  standings: ReactNode;
  teams: ReactNode;
  matchCount: number;
  teamCount: number;
}) {
  const [tab, setTab] = useState<TabKey>("overview");
  const tabs: Array<{ key: TabKey; label: string }> = [
    { key: "overview", label: "Overview & Rules" },
    { key: "matches", label: `Matches (${matchCount})` },
    { key: "standings", label: "Standings" },
    { key: "teams", label: `Teams (${teamCount})` },
  ];

  return (
    <div className="space-y-6">
      <div
        className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 border-b brass-hairline pb-4"
        role="tablist"
        aria-label="Tournament details"
      >
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`border px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.15em] transition-colors cursor-pointer ${
              tab === t.key
                ? "border-brass bg-brass text-night"
                : "border-line bg-night-elevated text-ivory-muted hover:border-brass"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" ? overview : null}
      {tab === "matches" ? matches : null}
      {tab === "standings" ? standings : null}
      {tab === "teams" ? teams : null}
    </div>
  );
}
