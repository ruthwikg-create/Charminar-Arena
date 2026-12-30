import { useEffect, useState } from "react";
import {
  SCORING_TABLE,
  type BracketMatch,
  type StandingsDivision,
} from "../data/tournament";
import {
  formatRoomCode,
  loadScoringRuntime,
  type ScoringRuntime,
} from "../lib/lobbyRuntime";
import { useArenaStore } from "../store/useArenaStore";

type HubTab = "standings" | "bracket" | "scoring";
type BoardKey = StandingsDivision;

function MatchNode({ match }: { match: BracketMatch }) {
  return (
    <div className={`es-match ${match.status === "TONIGHT" ? "is-next" : ""}`}>
      <div className="es-match-head">
        <span>{match.round}</span>
        <span className={match.status === "TONIGHT" ? "es-match-flag" : ""}>
          {match.time}
        </span>
      </div>
      <div className={`es-match-row ${match.winner === "A" ? "is-win" : ""}`}>
        <span className="es-seed">{match.seedA}</span>
        <span className="es-mteam">{match.teamA}</span>
        <span className="es-mscore">{match.scoreA}</span>
      </div>
      <div className={`es-match-row ${match.winner === "B" ? "is-win" : ""}`}>
        <span className="es-seed">{match.seedB}</span>
        <span className="es-mteam">{match.teamB}</span>
        <span className="es-mscore">{match.scoreB}</span>
      </div>
    </div>
  );
}

export function CompetitionHub() {
  const { state } = useArenaStore();
  const [tab, setTab] = useState<HubTab>("standings");
  const [board, setBoard] = useState<BoardKey>("overall");
  const [query, setQuery] = useState("");

  // Real WebAssembly scoring runtime (mirrors Rust & C++ kernels in /native/)
  const [runtime, setRuntime] = useState<ScoringRuntime | null>(null);
  const [calcPlace, setCalcPlace] = useState(1);
  const [calcElims, setCalcElims] = useState(6);
  const [calcTeams, setCalcTeams] = useState(144);
  const [calcRound, setCalcRound] = useState(1);

  useEffect(() => {
    let active = true;
    loadScoringRuntime().then((rt) => {
      if (active) setRuntime(rt);
    });
    return () => {
      active = false;
    };
  }, []);

  const q = query.trim().toLowerCase();
  const rows = state.standings[board].filter(
    (r) =>
      !q ||
      r.team.toLowerCase().includes(q) ||
      r.tag.toLowerCase().includes(q) ||
      r.city.toLowerCase().includes(q),
  );
  const logoByTag = new Map(state.teams.map((t) => [t.tag, t.logoUrl]));

  const computedScore = runtime ? runtime.calcScore(calcPlace, calcElims) : 0;
  const computedSeed = runtime ? runtime.lobbySeed(calcTeams, calcRound) : 0;
  const roomCode = formatRoomCode(computedSeed, calcRound);

  return (
    <section id="standings" className="es-section" aria-labelledby="standings-heading">
      <div className="es-sec-head">
        <div>
          <span className="es-kicker">03 · Competition Center</span>
          <h2 id="standings-heading" className="es-sec-title">
            Standings, Bracket &amp; Scoring
          </h2>
        </div>
        <p className="es-sec-sub">
          Updated from Discord match screenshots — no live broadcast needed. Use the WebAssembly calculator under Points System to verify lobby math.
        </p>
      </div>

      <div className="es-hub-bar">
        <div className="es-tabs" role="tablist" aria-label="Competition views">
          {(
            [
              ["standings", "Standings"],
              ["bracket", "Preseason Bracket"],
              ["scoring", "Points & Wasm Calc"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={`es-tab ${tab === id ? "is-active" : ""}`}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "standings" && (
          <div className="es-board-tools">
            <div className="es-pill-group">
              {(
                [
                  ["overall", "Overall"],
                  ["qualifier", "City Qualifier"],
                  ["collegiate", "Collegiate"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`es-mini-pill ${board === id ? "is-active" : ""}`}
                  onClick={() => setBoard(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search team or city..."
              aria-label="Filter standings by team, tag, or city"
              className="es-search"
            />
          </div>
        )}
      </div>

      {tab === "standings" && (
        <div className="es-table-scroll">
          <table className="es-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Squad</th>
                <th className="es-hide-sm">City</th>
                <th>MP</th>
                <th>Wins</th>
                <th>Elims</th>
                <th className="es-hide-sm">Placement</th>
                <th className="es-right">Points</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="es-empty">
                    No squads match &ldquo;{query}&rdquo;. Clear the filter to view all teams.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={`${board}-${r.tag}`} className={r.rank <= 3 ? "is-top" : ""}>
                    <td className="es-rank-cell">0{r.rank}</td>
                    <td>
                      <div className="es-team-inline">
                        {logoByTag.get(r.tag) && (
                          <img src={logoByTag.get(r.tag)} alt="" className="ca-logo-thumb" />
                        )}
                        <span className="es-tag">{r.tag}</span>
                        <span>{r.team}</span>
                      </div>
                    </td>
                    <td className="es-hide-sm es-dim">{r.city}</td>
                    <td>{r.matches}</td>
                    <td>{r.wins}</td>
                    <td>{r.elims}</td>
                    <td className="es-hide-sm es-dim">{r.placementPts}</td>
                    <td className="es-right es-pts">{r.totalPts}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === "bracket" && (
        <div className="es-bracket-panel">
          <p className="es-bracket-caption">
            Deccan Winter Scrims · Online Preseason Bracket (Dec 2026) — played from home, zero broadcast.
          </p>
          <div className="es-bracket-scroll">
            <div className="es-bracket-grid">
              <div className="es-bcol">
                <div className="es-bcol-lbl">Quarterfinals</div>
                <div className="es-bcol-list">
                  {state.bracket.quarters.map((m) => (
                    <MatchNode key={m.id} match={m} />
                  ))}
                </div>
              </div>
              <div className="es-bcol">
                <div className="es-bcol-lbl">Semifinals</div>
                <div className="es-bcol-list es-bcol-list--semis">
                  {state.bracket.semis.map((m) => (
                    <MatchNode key={m.id} match={m} />
                  ))}
                </div>
              </div>
              <div className="es-bcol">
                <div className="es-bcol-lbl">Online Final</div>
                <div className="es-bcol-list">
                  <MatchNode match={state.bracket.final} />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === "scoring" && (
        <div className="es-scoring-grid">
          <div className="es-scoring-list">
            {SCORING_TABLE.map((row) => (
              <div key={row.rank} className="es-scoring-row">
                <strong className="es-scoring-rank">{row.rank}</strong>
                <span className="es-scoring-pts">{row.points}</span>
                <span className="es-dim">{row.note}</span>
              </div>
            ))}
          </div>

          <aside className="es-scoring-note">
            <span className="es-kicker">
              WebAssembly Score &amp; Seed Kernel ({runtime?.engine ?? "loading"})
            </span>
            <p className="es-wasm-sub">
              Executes <code>/wasm/scoring.wasm</code> matching the Rust (<code>lib.rs</code>) and C++ (<code>bracket_engine.cpp</code>) kernels.
            </p>
            <div className="es-calc-grid">
              <label>
                <span>Placement (1–12)</span>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={calcPlace}
                  onChange={(e) => setCalcPlace(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
                />
              </label>
              <label>
                <span>Eliminations</span>
                <input
                  type="number"
                  min={0}
                  max={40}
                  value={calcElims}
                  onChange={(e) => setCalcElims(Math.max(0, Math.min(40, Number(e.target.value) || 0)))}
                />
              </label>
              <label>
                <span>Lobby Squads</span>
                <input
                  type="number"
                  min={2}
                  max={144}
                  value={calcTeams}
                  onChange={(e) => setCalcTeams(Math.max(2, Math.min(144, Number(e.target.value) || 2)))}
                />
              </label>
              <label>
                <span>Round #</span>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={calcRound}
                  onChange={(e) => setCalcRound(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
                />
              </label>
            </div>
            <div className="es-calc-out">
              <div>
                <span className="es-lbl">Match Total</span>
                <strong>{computedScore} PTS</strong>
              </div>
              <div>
                <span className="es-lbl">Room Seed Code</span>
                <strong>{roomCode}</strong>
              </div>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
