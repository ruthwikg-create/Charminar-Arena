import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { TOURNAMENT_FAQS } from "../data/tournament";

type RuleTab = "online" | "checkin" | "fairplay" | "proof";

const RULE_TABS: Array<[RuleTab, string]> = [
  ["online", "Play From Home"],
  ["checkin", "Discord Check-In"],
  ["fairplay", "Fair Play"],
  ["proof", "No Broadcast"],
];

const RULE_ROWS: Record<RuleTab, Array<{ label: string; detail: string }>> = {
  online: [
    { label: "Location", detail: "Play from your own home setup, PC, or phone. No separate physical arena." },
    { label: "Cost / Prize", detail: "Free to enter. Zero cash prize pool — pure community rank and bragging rights." },
    { label: "ID Check", detail: "No DigiLocker, Aadhaar, PAN, or government photo ID is ever collected." },
  ],
  checkin: [
    { label: "Window", detail: "13:00 IST on Sunday, 31 Jan 2027 inside Discord captain channels." },
    { label: "Room Codes", detail: "Private custom room ID and password drop at 13:30 IST before 14:00 IST start." },
    { label: "Roster", detail: "4 core player IGNs/UIDs required; 1 optional substitute permitted." },
  ],
  fairplay: [
    { label: "Cheats", detail: "Zero scripts, hacks, macros, or unauthorized tools. Instant removal if caught." },
    { label: "Accounts", detail: "Play strictly on the registered in-game UID listed in your pass." },
    { label: "Respect", detail: "Keep Discord lobby channels clean and respectful to opposing squads." },
  ],
  proof: [
    { label: "Broadcast", detail: "No live Twitch or YouTube streams and no shoutcaster production." },
    { label: "Results", detail: "Captains post end-match scoreboard screenshots in Discord right after each game." },
    { label: "Standings", detail: "Admins verify screenshots and publish final scores directly to this site." },
  ],
};

export function RulesFaqSection() {
  const [tab, setTab] = useState<RuleTab>("online");
  const [openFaq, setOpenFaq] = useState<number>(0);

  return (
    <section id="rules" className="es-section" aria-labelledby="rules-heading">
      <div className="es-rules-grid">
        <div>
          <span className="es-kicker">09 · Rulebook &amp; FAQ</span>
          <h2 id="rules-heading" className="es-sec-title">
            Simple Online Rules
          </h2>

          <div className="es-tabs es-tabs--tight" role="tablist" aria-label="Rulebook sections">
            {RULE_TABS.map(([id, label]) => (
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

          <dl className="es-rule-list">
            {RULE_ROWS[tab].map((row) => (
              <div key={row.label} className="es-rule-row">
                <dt>{row.label}</dt>
                <dd>{row.detail}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="es-faq-col">
          <span className="es-kicker">Direct Answers</span>
          <div className="es-faq-list">
            {TOURNAMENT_FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="es-faq-item">
                  <button
                    type="button"
                    className="es-faq-btn"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      size={16}
                      className={`es-chev ${isOpen ? "is-rot" : ""}`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && <p className="es-faq-ans">{item.a}</p>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
