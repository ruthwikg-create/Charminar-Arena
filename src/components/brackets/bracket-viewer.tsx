import type { Match } from "@/lib/types";
import { formatIST } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/arch-frame";

/**
 * Clean official esports single-elimination bracket viewer.
 * Horizontal swipe/scroll on mobile and desktop — no cluttered zoom buttons.
 */
export function BracketViewer({ matches }: { matches: Match[] }) {
  const rounds = new Map<number, Match[]>();
  for (const m of matches) {
    const arr = rounds.get(m.round_number) ?? [];
    arr.push(m);
    rounds.set(m.round_number, arr);
  }
  const orderedRounds = [...rounds.entries()].sort((a, b) => a[0] - b[0]);

  if (orderedRounds.length === 0) {
    return (
      <div className="border brass-hairline bg-night-elevated p-14 text-center space-y-2">
        <div className="font-display text-2xl text-ivory">Bracket Not Seeded Yet</div>
        <p className="text-sm text-ivory-muted">
          Matchups appear here once admins lock registration and seed the elimination tree.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto border brass-hairline bg-night-elevated p-6 sm:p-8">
      <div className="flex items-stretch gap-12 min-w-max">
        {orderedRounds.map(([roundNum, roundMatches], roundIdx) => {
          const isLastRound = roundIdx === orderedRounds.length - 1;
          return (
            <div
              key={roundNum}
              className="relative flex flex-col justify-around gap-8 min-w-[285px]"
            >
              <div className="flex items-center justify-between border-b brass-hairline pb-2.5">
                <span className="font-display text-base font-extrabold tracking-wider text-brass">
                  {roundMatches[0]?.stage ?? `Round ${roundNum}`}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-ivory-muted">
                  {roundMatches.length} Match{roundMatches.length > 1 ? "es" : ""}
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-around gap-8">
                {roundMatches.map((m) => {
                  const aWon = Boolean(m.winner_team_id && m.winner_team_id === m.team_a_id);
                  const bWon = Boolean(m.winner_team_id && m.winner_team_id === m.team_b_id);
                  return (
                    <div key={m.id} className="relative">
                      <div className="border brass-hairline bg-night">
                        <div className="flex items-center justify-between border-b brass-hairline px-3 py-2 text-[10px] uppercase tracking-[0.16em] text-ivory-muted">
                          <span className="truncate font-semibold text-ivory/80">
                            {m.title}
                            {m.map_name ? ` · ${m.map_name}` : ""}
                          </span>
                          <StatusBadge status={m.status} />
                        </div>

                        <div
                          className={`flex items-center justify-between border-b border-white/10 px-3.5 py-2.5 text-sm ${
                            aWon ? "bg-teal/15 border-l-2 border-l-teal" : ""
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-[10px] text-brass w-8 shrink-0">
                              {m.team_a?.tag ?? "TBD"}
                            </span>
                            <span
                              className={`truncate ${
                                aWon ? "font-bold text-ivory" : "text-ivory/85"
                              }`}
                            >
                              {m.team_a?.name ?? "To Be Decided"}
                            </span>
                          </div>
                          <span
                            className={`font-display text-lg font-black ml-3 tabular-nums ${
                              aWon ? "text-teal-bright" : "text-ivory-muted"
                            }`}
                          >
                            {m.team_a_score ?? "—"}
                          </span>
                        </div>

                        <div
                          className={`flex items-center justify-between px-3.5 py-2.5 text-sm ${
                            bWon ? "bg-teal/15 border-l-2 border-l-teal" : ""
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-[10px] text-brass w-8 shrink-0">
                              {m.team_b?.tag ?? "TBD"}
                            </span>
                            <span
                              className={`truncate ${
                                bWon ? "font-bold text-ivory" : "text-ivory/85"
                              }`}
                            >
                              {m.team_b?.name ?? "To Be Decided"}
                            </span>
                          </div>
                          <span
                            className={`font-display text-lg font-black ml-3 tabular-nums ${
                              bWon ? "text-teal-bright" : "text-ivory-muted"
                            }`}
                          >
                            {m.team_b_score ?? "—"}
                          </span>
                        </div>

                        <div className="border-t border-white/5 bg-white/[0.02] px-3 py-1.5 text-[10px] text-ivory-muted">
                          {formatIST(m.starts_at)}
                        </div>
                      </div>

                      {/* Subtle horizontal connector line into next round */}
                      {!isLastRound ? (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1/2 -right-12 h-[1px] w-12 bg-brass/40"
                        />
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
