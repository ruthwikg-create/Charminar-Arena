import { ArrowUpRight } from "lucide-react";
import { useArenaStore } from "../store/useArenaStore";

export function TournamentsSection() {
  const { state } = useArenaStore();
  const list = state.tournaments;
  const featured = list.find((t) => t.featured) ?? list[0];
  if (!featured) return null;
  const others = list.filter((t) => t.id !== featured.id);
  const featuredPct = Math.min(100, Math.round((featured.filled / featured.capacity) * 100));

  return (
    <section id="tournaments" className="es-section" aria-labelledby="tournaments-heading">
      <div className="es-sec-head">
        <div>
          <span className="es-kicker">01 · Online Circuit</span>
          <h2 id="tournaments-heading" className="es-sec-title">
            Upcoming Custom Rooms
          </h2>
        </div>
        <p className="es-sec-sub">
          Free play-from-home tournaments across Hyderabad &amp; Telangana. No venue, no live stream, no cash prize, no ID check.
        </p>
      </div>

      <div className="es-circuit-grid">
        <article className="es-featured-card">
          {/* Pure typographic crimson-and-white tournament header — zero card images */}
          <div className="es-featured-banner">
            <div className="es-featured-badges">
              <span className="es-badge es-badge--red">ONLINE · REG OPEN</span>
              <span className="es-badge es-badge--dark">{featured.date}</span>
            </div>
            <div className="es-featured-wordmark" aria-hidden="true">
              <span className="es-fw-white">CHARMINAR</span>{" "}
              <span className="es-fw-red">ARENA</span>
            </div>
            <span className="es-featured-stamp">CUSTOM ROOMS · DISCORD CHECK-IN · PLAY FROM HOME</span>
          </div>

          <div className="es-featured-body">
            <h3 className="es-featured-title">{featured.title}</h3>
            <p className="es-featured-meta">
              {featured.dayTime} · {featured.mode}
            </p>
            <p className="es-featured-desc">{featured.summary}</p>

            <div className="es-featured-metrics">
              <div>
                <span className="es-lbl">What You Play For</span>
                <strong className="es-val-sm">{featured.reward}</strong>
              </div>
              <div>
                <span className="es-lbl">Format</span>
                <strong className="es-val-sm">{featured.format}</strong>
              </div>
              <div>
                <span className="es-lbl">Registered</span>
                <strong className="es-val-sm">
                  {featured.filled} / {featured.capacity} ({featuredPct}%)
                </strong>
              </div>
            </div>

            <div className="es-slot-track" aria-hidden="true">
              <div className="es-slot-fill" style={{ width: `${featuredPct}%` }} />
            </div>

            <div className="es-featured-foot">
              <span className="es-lbl">Free entry · Zero prize pool · No DigiLocker</span>
              <a href="#contact" className="es-inline-cta">
                Reserve Room Slot <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            </div>
          </div>
        </article>

        <div className="es-event-rail">
          {others.map((item) => {
            const pct = Math.min(100, Math.round((item.filled / item.capacity) * 100));
            return (
              <article key={item.id} className="es-rail-event">
                <div className="es-rail-event-top">
                  <span className="es-mono-date">{item.date}</span>
                  <span
                    className={`es-badge ${
                      item.status === "REG OPEN" ? "es-badge--outline" : "es-badge--muted"
                    }`}
                  >
                    {item.status}
                  </span>
                </div>

                <h3 className="es-rail-event-title">{item.title}</h3>
                <p className="es-rail-event-desc">{item.summary}</p>

                <div className="es-rail-event-meta">
                  <span>{item.reward}</span>
                  <span>{item.format}</span>
                  <span>{item.filled}/{item.capacity} ({pct}%)</span>
                </div>

                <a href="#contact" className="es-text-link">
                  {item.status === "INVITATIONAL" ? "Match Details" : "Join Room List"}{" "}
                  <ArrowUpRight size={13} aria-hidden="true" />
                </a>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
