import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { HONESTY_PILLARS } from "../data/tournament";
import { useArenaStore } from "../store/useArenaStore";

export function PrizesTeamsSection() {
  const { state } = useArenaStore();
  const [openTag, setOpenTag] = useState<string>(state.teams[0]?.tag ?? "HYD");

  return (
    <>
      <section id="transparency" className="es-section" aria-labelledby="transparency-heading">
        <div className="es-sec-head">
          <div>
            <span className="es-kicker">04 · Plain Rules &amp; Expectations</span>
            <h2 id="transparency-heading" className="es-sec-title">
              No Hype. Just Online Games.
            </h2>
          </div>
          <p className="es-sec-sub">
            We run like real grassroots online brackets — clear upfront so nobody expects a LAN hall, broadcast desk, prize check, or ID gate.
          </p>
        </div>

        <div className="es-honesty-grid">
          {HONESTY_PILLARS.map((item) => (
            <article key={item.title} className="es-honesty-card">
              <span className="es-badge es-badge--outline">{item.status}</span>
              <h3>{item.title}</h3>
              <p>{item.detail}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="teams" className="es-section" aria-labelledby="teams-heading">
        <div className="es-sec-head">
          <div>
            <span className="es-kicker">05 · Seeded Squads</span>
            <h2 id="teams-heading" className="es-sec-title">
              Teams &amp; Rosters ({state.teams.length})
            </h2>
          </div>
          <p className="es-sec-sub">
            Click any squad to view its players. Admins can upload team logos and add or remove players inside the Admin Panel.
          </p>
        </div>

        <div className="es-teams-grid">
          {state.teams.map((team) => {
            const isOpen = openTag === team.tag;
            return (
              <article key={team.tag} className={`es-team-item ${isOpen ? "is-open" : ""}`}>
                <button
                  type="button"
                  className="es-team-btn"
                  aria-expanded={isOpen}
                  onClick={() => setOpenTag(isOpen ? "" : team.tag)}
                >
                  <div className="es-team-top">
                    <div className="es-team-brand">
                      {team.logoUrl && (
                        <img src={team.logoUrl} alt={`${team.name} logo`} className="ca-logo-thumb" />
                      )}
                      <span className="es-tag">{team.tag}</span>
                    </div>
                    <span className="es-team-seed">{team.seed}</span>
                  </div>
                  <div className="es-team-name-row">
                    <h3>{team.name}</h3>
                    <ChevronDown
                      size={15}
                      className={`es-chev ${isOpen ? "is-rot" : ""}`}
                      aria-hidden="true"
                    />
                  </div>
                  <p className="es-team-city">
                    {team.city} · {team.record}
                  </p>
                </button>

                {isOpen && (
                  <ul className="es-roster-list">
                    {team.roster.length === 0 ? (
                      <li className="es-dim">No players listed yet.</li>
                    ) : (
                      team.roster.map((p, idx) => (
                        <li key={`${p.ign}-${idx}`}>
                          <span className="es-role">{p.role}</span>
                          <span className="es-ign">
                            {p.ign}
                            {p.uid ? ` · ${p.uid}` : ""}
                          </span>
                        </li>
                      ))
                    )}
                  </ul>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </>
  );
}
