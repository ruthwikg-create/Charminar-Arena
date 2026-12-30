import { ArrowRight } from "lucide-react";
import { FORMAT_STAGES, MATCH_DAY_SCHEDULE } from "../data/tournament";

export function FormatSection() {
  return (
    <section id="format" className="es-section" aria-labelledby="format-heading">
      <div className="es-sec-head">
        <div>
          <span className="es-kicker">02 · Play From Home</span>
          <h2 id="format-heading" className="es-sec-title">
            How Custom Lobbies Run
          </h2>
        </div>
        <p className="es-sec-sub">
          No separate arena required. Every round is played from your home setup via Discord room codes and screenshot score verification.
        </p>
      </div>

      <div className="es-stages">
        {FORMAT_STAGES.map((stage, idx) => (
          <div key={stage.step} className="es-stage-col">
            <div className="es-stage-top">
              <span className="es-stage-num">{stage.step}</span>
              {idx < FORMAT_STAGES.length - 1 && (
                <ArrowRight size={16} className="es-stage-arrow" aria-hidden="true" />
              )}
            </div>
            <h3 className="es-stage-title">{stage.title}</h3>
            <p className="es-stage-metric">{stage.metric}</p>
            <p className="es-stage-detail">{stage.detail}</p>
          </div>
        ))}
      </div>

      <div className="es-timetable">
        <div className="es-sub-bar">
          <h3>Online Match-Day Schedule</h3>
          <span>Sunday · 31 Jan 2027 · All times IST · No broadcast</span>
        </div>

        <div className="es-tt-list">
          {MATCH_DAY_SCHEDULE.map((slot) => (
            <div key={slot.time} className="es-tt-row">
              <span className="es-tt-time">{slot.time}</span>
              <strong className="es-tt-title">{slot.title}</strong>
              <span className="es-tt-zone">{slot.zone}</span>
              <span className="es-tt-note">{slot.note}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
