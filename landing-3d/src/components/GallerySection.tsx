import { VENUE_FACTS } from "../data/tournament";

const COMMUNITY_PILLARS = [
  {
    idx: "01",
    kicker: "Host City · Telangana",
    title: "Built For Hyderabad Players",
    caption:
      "Uniting local squads, college teams, and solo grinders online — zero physical venue required.",
  },
  {
    idx: "02",
    kicker: "100% Online Lobbies",
    title: "Play From Your Own Setup",
    caption:
      "Join custom rooms from home on your own device, headset, and internet connection from anywhere in India.",
  },
] as const;

export function GallerySection() {
  return (
    <section id="gallery" className="es-section" aria-labelledby="gallery-heading">
      <div className="es-sec-head">
        <div>
          <span className="es-kicker">06 · Community</span>
          <h2 id="gallery-heading" className="es-sec-title">
            Hyderabad Online Community
          </h2>
        </div>
        <p className="es-sec-sub">
          Pure competition — no stock photos, no separate physical arena, no broadcast stage, and zero third-party game branding.
        </p>
      </div>

      <div className="es-community-grid es-community-grid--two">
        {COMMUNITY_PILLARS.map((item) => (
          <article key={item.idx} className="es-comm-card">
            <div className="es-comm-top">
              <span className="es-comm-idx">{item.idx}</span>
              <span className="es-comm-kicker">{item.kicker}</span>
            </div>
            <h3 className="es-comm-title">{item.title}</h3>
            <p className="es-comm-desc">{item.caption}</p>
          </article>
        ))}
      </div>

      <div className="es-facts">
        {VENUE_FACTS.map((fact) => (
          <div key={fact.label} className="es-fact-item">
            <strong>{fact.value}</strong>
            <span>{fact.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
