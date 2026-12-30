import { useState, type FormEvent } from "react";
import { Check, Copy, Printer } from "lucide-react";
import { useArenaStore } from "../store/useArenaStore";

interface FormValues {
  squadName: string;
  tag: string;
  discord: string;
  email: string;
  city: string;
  format: string;
  igns: string;
  agreed: boolean;
}

interface FormErrors {
  squadName?: string;
  discord?: string;
  email?: string;
  igns?: string;
  agreed?: string;
}

const INITIAL_VALUES: FormValues = {
  squadName: "",
  tag: "",
  discord: "",
  email: "",
  city: "Hyderabad",
  format: "Squads (4 Players · Online)",
  igns: "",
  agreed: false,
};

function validateForm(values: FormValues): FormErrors {
  const errors: FormErrors = {};
  if (!values.squadName.trim()) errors.squadName = "Enter your squad name.";
  if (!values.discord.trim()) errors.discord = "Enter captain Discord username (for room codes).";
  const email = values.email.trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Enter a valid contact email.";
  }
  if (values.igns.trim().length < 6) {
    errors.igns = "List your 4 player IGNs / UIDs (6+ chars).";
  }
  if (!values.agreed) errors.agreed = "Acknowledge online play-from-home rules.";
  return errors;
}

function makePassId(seed: string): string {
  let sum = 0;
  for (let i = 0; i < seed.length; i++) {
    sum = (sum * 31 + seed.charCodeAt(i)) % 9000;
  }
  return `CA-ONL-27-${String(1000 + sum)}`;
}

export function ContactSection() {
  const { logRegistration } = useArenaStore();
  const [values, setValues] = useState<FormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<FormErrors>({});
  const [pass, setPass] = useState<{
    id: string;
    squadName: string;
    tag: string;
    discord: string;
    city: string;
    format: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const nextErrors = validateForm(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const nextPass = {
      id: makePassId(values.squadName.trim() + values.discord.trim()),
      squadName: values.squadName.trim(),
      tag: values.tag.trim().toUpperCase().slice(0, 4) || "HYD",
      discord: values.discord.trim(),
      city: values.city.trim() || "Hyderabad",
      format: values.format,
    };
    setPass(nextPass);
    logRegistration({
      ...nextPass,
      email: values.email.trim(),
      igns: values.igns.trim(),
    });
    setValues(INITIAL_VALUES);
    setCopied(false);
  };

  const handleCopyPass = async () => {
    if (!pass) return;
    const text = `Charminar Arena Online Lobby Pass\nID: ${pass.id}\nSquad: [${pass.tag}] ${pass.squadName}\nDiscord: ${pass.discord}\nFormat: ${pass.format}\nPlay from home — 31 Jan 2027 (Room codes on Discord at 13:30 IST).`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Visual confirmation even without clipboard permission
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section id="contact" className="es-section es-register-band" aria-labelledby="contact-heading">
      <div className="es-reg-grid">
        <div className="es-reg-info">
          <span className="es-kicker">09 · Online Lobby Signup</span>
          <h2 id="contact-heading" className="es-sec-title">
            Join The Next Lobby
          </h2>
          <p className="es-sec-sub">
            Sign up for the <strong>31 Jan 2027 Online Qualifier</strong>. No physical venue, no cash prize, no live broadcast, and zero DigiLocker or government ID needed.
          </p>

          <dl className="es-venue-dl">
            <div>
              <dt>Where To Play</dt>
              <dd>From your own home (private custom rooms)</dd>
            </div>
            <div>
              <dt>Discord Check-In</dt>
              <dd>Sunday, 31 Jan 2027 · 13:00 IST (room codes 13:30 IST)</dd>
            </div>
            <div>
              <dt>Entry &amp; ID Policy</dt>
              <dd>Free entry · No prize pool · No DigiLocker / Govt ID</dd>
            </div>
          </dl>
        </div>

        <div className="es-reg-panel">
          {pass ? (
            <div className="es-pass" role="status" aria-live="polite">
              <div className="es-pass-head">
                <span className="es-badge es-badge--red">ONLINE PASS ISSUED</span>
                <span className="es-pass-id">{pass.id}</span>
              </div>
              <h3 className="es-pass-squad">
                <span className="es-tag">{pass.tag}</span> {pass.squadName}
              </h3>
              <p className="es-pass-body">
                Queued for <strong>{pass.format}</strong> · Discord{" "}
                <strong>{pass.discord}</strong> ({pass.city}). Custom room codes
                drop in Discord on <strong>31 Jan 2027 at 13:30 IST</strong> — play from home, no ID required.
              </p>
              <div className="es-pass-actions">
                <button type="button" className="es-btn es-btn--primary" onClick={handleCopyPass}>
                  {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                  <span>{copied ? "Pass Copied" : "Copy Pass ID"}</span>
                </button>
                <button type="button" className="es-btn es-btn--ghost" onClick={() => window.print()}>
                  <Printer size={15} aria-hidden="true" />
                  <span>Print Pass</span>
                </button>
                <button type="button" className="es-text-link" onClick={() => setPass(null)}>
                  Register another squad
                </button>
              </div>
            </div>
          ) : (
            <form className="es-form" onSubmit={handleSubmit} noValidate>
              <div className="es-form-2">
                <div className="es-field">
                  <label htmlFor="reg-squad">Squad Name</label>
                  <input
                    id="reg-squad"
                    type="text"
                    placeholder="Deccan Reign"
                    value={values.squadName}
                    aria-invalid={Boolean(errors.squadName)}
                    onChange={(e) => {
                      setValues((v) => ({ ...v, squadName: e.target.value }));
                      if (errors.squadName) setErrors((err) => ({ ...err, squadName: undefined }));
                    }}
                  />
                  {errors.squadName && <span className="es-err">{errors.squadName}</span>}
                </div>

                <div className="es-field">
                  <label htmlFor="reg-tag">Team Tag (Optional)</label>
                  <input
                    id="reg-tag"
                    type="text"
                    maxLength={4}
                    placeholder="HYD"
                    value={values.tag}
                    onChange={(e) => setValues((v) => ({ ...v, tag: e.target.value }))}
                  />
                </div>
              </div>

              <div className="es-form-2">
                <div className="es-field">
                  <label htmlFor="reg-discord">Captain Discord Handle</label>
                  <input
                    id="reg-discord"
                    type="text"
                    placeholder="@sairam_hyd"
                    value={values.discord}
                    aria-invalid={Boolean(errors.discord)}
                    onChange={(e) => {
                      setValues((v) => ({ ...v, discord: e.target.value }));
                      if (errors.discord) setErrors((err) => ({ ...err, discord: undefined }));
                    }}
                  />
                  {errors.discord && <span className="es-err">{errors.discord}</span>}
                </div>

                <div className="es-field">
                  <label htmlFor="reg-email">Contact Email</label>
                  <input
                    id="reg-email"
                    type="email"
                    placeholder="captain@squad.in"
                    value={values.email}
                    aria-invalid={Boolean(errors.email)}
                    onChange={(e) => {
                      setValues((v) => ({ ...v, email: e.target.value }));
                      if (errors.email) setErrors((err) => ({ ...err, email: undefined }));
                    }}
                  />
                  {errors.email && <span className="es-err">{errors.email}</span>}
                </div>
              </div>

              <div className="es-form-2">
                <div className="es-field">
                  <label htmlFor="reg-city">City</label>
                  <input
                    id="reg-city"
                    type="text"
                    placeholder="Hyderabad"
                    value={values.city}
                    onChange={(e) => setValues((v) => ({ ...v, city: e.target.value }))}
                  />
                </div>

                <div className="es-field">
                  <label htmlFor="reg-format">Lobby Format</label>
                  <select
                    id="reg-format"
                    value={values.format}
                    onChange={(e) => setValues((v) => ({ ...v, format: e.target.value }))}
                  >
                    <option>Squads (4 Players · Online)</option>
                    <option>Duos (2 Players · Online)</option>
                    <option>College Scrims (Online)</option>
                  </select>
                </div>
              </div>

              <div className="es-field">
                <label htmlFor="reg-igns">Player IGNs &amp; In-Game UIDs</label>
                <textarea
                  id="reg-igns"
                  rows={3}
                  placeholder="IGL, Entry, Support, Flex + optional sub (no govt ID needed)..."
                  value={values.igns}
                  aria-invalid={Boolean(errors.igns)}
                  onChange={(e) => {
                    setValues((v) => ({ ...v, igns: e.target.value }));
                    if (errors.igns) setErrors((err) => ({ ...err, igns: undefined }));
                  }}
                />
                {errors.igns && <span className="es-err">{errors.igns}</span>}
              </div>

              <label className="es-check">
                <input
                  type="checkbox"
                  checked={values.agreed}
                  onChange={(e) => {
                    setValues((v) => ({ ...v, agreed: e.target.checked }));
                    if (errors.agreed) setErrors((err) => ({ ...err, agreed: undefined }));
                  }}
                />
                <span>
                  I understand this is a free, play-from-home online tournament with no separate arena, no live broadcast, no cash prize pool, and no DigiLocker/ID check.
                </span>
              </label>
              {errors.agreed && <span className="es-err">{errors.agreed}</span>}

              <div className="es-form-foot">
                <button type="submit" className="es-btn es-btn--primary">
                  Issue Online Lobby Pass
                </button>
                <span className="es-demo-note">
                  Preview mode — connect your Discord webhook or API before live launch.
                </span>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
