import { useState, type FormEvent } from "react";
import { Check, Copy, Mail } from "lucide-react";
import { useArenaStore } from "../store/useArenaStore";

const TARGET_EMAIL = "charminararena@gmail.com";

interface CampusValues {
  institution: string;
  coordinator: string;
  email: string;
  phone: string;
  expectedTeams: string;
  preferredDate: string;
  notes: string;
}

interface CampusErrors {
  institution?: string;
  coordinator?: string;
  email?: string;
  notes?: string;
}

const INITIAL: CampusValues = {
  institution: "",
  coordinator: "",
  email: "",
  phone: "",
  expectedTeams: "16",
  preferredDate: "",
  notes: "",
};

function validate(v: CampusValues): CampusErrors {
  const errs: CampusErrors = {};
  if (!v.institution.trim()) errs.institution = "Enter your university or college name.";
  if (!v.coordinator.trim()) errs.coordinator = "Enter the coordinator name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) {
    errs.email = "Enter a valid coordinator email.";
  }
  if (v.notes.trim().length < 8) {
    errs.notes = "Add tournament details or Discord invite info (8+ chars).";
  }
  return errs;
}

export function CampusSection() {
  const { logCampusRequest } = useArenaStore();
  const [values, setValues] = useState<CampusValues>(INITIAL);
  const [errors, setErrors] = useState<CampusErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<
    | null
    | { mode: "sent"; institution: string; email: string }
    | { mode: "draft"; institution: string; mailto: string; summary: string; reason: string }
  >(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nextErr = validate(values);
    setErrors(nextErr);
    if (Object.keys(nextErr).length > 0) return;

    const clean = {
      institution: values.institution.trim(),
      coordinator: values.coordinator.trim(),
      email: values.email.trim(),
      phone: values.phone.trim(),
      expectedTeams: values.expectedTeams.trim(),
      preferredDate: values.preferredDate.trim(),
      notes: values.notes.trim(),
    };

    const summary = [
      `University / College Tournament Request`,
      `Institution: ${clean.institution}`,
      `Coordinator: ${clean.coordinator}`,
      `Email: ${clean.email}`,
      clean.phone ? `Phone / WhatsApp: ${clean.phone}` : "",
      clean.expectedTeams ? `Expected Squads: ${clean.expectedTeams}` : "",
      clean.preferredDate ? `Preferred Date: ${clean.preferredDate}` : "",
      ``,
      `Details / Discord:`,
      clean.notes,
    ]
      .filter(Boolean)
      .join("\n");

    const mailto = `mailto:${TARGET_EMAIL}?subject=${encodeURIComponent(
      `[College Request] ${clean.institution} — Online Tournament`,
    )}&body=${encodeURIComponent(summary)}`;

    setSubmitting(true);
    logCampusRequest(clean);
    try {
      const res = await fetch("/api/campus-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(clean),
      });
      if (res.ok) {
        setResult({ mode: "sent", institution: clean.institution, email: clean.email });
        setValues(INITIAL);
      } else {
        setResult({
          mode: "draft",
          institution: clean.institution,
          mailto,
          summary,
          reason:
            res.status === 503
              ? "Server email isn't configured yet — deploy with GMAIL_APP_PASSWORD on Vercel, or send directly via email draft below."
              : "Direct email API isn't reachable on local preview — send your request directly to charminararena@gmail.com below.",
        });
      }
    } catch {
      setResult({
        mode: "draft",
        institution: clean.institution,
        mailto,
        summary,
        reason:
          "Direct email API isn't reachable on local preview — send your request directly to charminararena@gmail.com below.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!result || result.mode !== "draft") return;
    try {
      await navigator.clipboard.writeText(result.summary);
    } catch {
      // Visual confirmation even without clipboard permission
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section id="campus" className="es-section" aria-labelledby="campus-heading">
      <div className="es-reg-grid">
        <div className="es-reg-info">
          <span className="es-kicker">07 · Universities &amp; Colleges</span>
          <h2 id="campus-heading" className="es-sec-title">
            Host For Your Campus
          </h2>
          <p className="es-sec-sub">
            Run a private online custom-room bracket for your university club, hostel, or student council. All requests go directly to{" "}
            <strong>{TARGET_EMAIL}</strong>.
          </p>

          <dl className="es-venue-dl">
            <div>
              <dt>Format</dt>
              <dd>Free online custom rooms — students play from home or hostel</dd>
            </div>
            <div>
              <dt>Direct Campus Inbox</dt>
              <dd>
                <a href={`mailto:${TARGET_EMAIL}`} className="es-inline-cta">
                  {TARGET_EMAIL}
                </a>
              </dd>
            </div>
            <div>
              <dt>No Extra Overhead</dt>
              <dd>No venue needed, no broadcast, no cash prize pool, no DigiLocker/ID</dd>
            </div>
          </dl>
        </div>

        <div className="es-reg-panel">
          {result?.mode === "sent" ? (
            <div className="es-pass" role="status" aria-live="polite">
              <div className="es-pass-head">
                <span className="es-badge es-badge--red">REQUEST SENT</span>
                <span className="es-pass-id">TO {TARGET_EMAIL}</span>
              </div>
              <h3 className="es-pass-squad">{result.institution}</h3>
              <p className="es-pass-body">
                Your college tournament request was sent directly to{" "}
                <strong>{TARGET_EMAIL}</strong>, and a confirmation copy was mailed from{" "}
                <strong>{TARGET_EMAIL}</strong> to <strong>{result.email}</strong>.
              </p>
              <div className="es-pass-actions">
                <button type="button" className="es-text-link" onClick={() => setResult(null)}>
                  Submit another campus request
                </button>
              </div>
            </div>
          ) : result?.mode === "draft" ? (
            <div className="es-pass" role="status" aria-live="polite">
              <div className="es-pass-head">
                <span className="es-badge es-badge--outline">READY TO EMAIL</span>
                <span className="es-pass-id">{TARGET_EMAIL}</span>
              </div>
              <h3 className="es-pass-squad">{result.institution}</h3>
              <p className="es-pass-body">{result.reason}</p>
              <div className="es-pass-actions">
                <a href={result.mailto} className="es-btn es-btn--primary">
                  <Mail size={15} aria-hidden="true" />
                  <span>Open Email Draft</span>
                </a>
                <button type="button" className="es-btn es-btn--ghost" onClick={handleCopy}>
                  {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                  <span>{copied ? "Copied" : "Copy Details"}</span>
                </button>
                <button type="button" className="es-text-link" onClick={() => setResult(null)}>
                  Edit request
                </button>
              </div>
            </div>
          ) : (
            <form className="es-form" onSubmit={handleSubmit} noValidate>
              <div className="es-form-2">
                <div className="es-field">
                  <label htmlFor="campus-inst">University / College Name</label>
                  <input
                    id="campus-inst"
                    type="text"
                    placeholder="Osmania University / IIIT Hyderabad"
                    value={values.institution}
                    aria-invalid={Boolean(errors.institution)}
                    onChange={(e) => {
                      setValues((v) => ({ ...v, institution: e.target.value }));
                      if (errors.institution) setErrors((err) => ({ ...err, institution: undefined }));
                    }}
                  />
                  {errors.institution && <span className="es-err">{errors.institution}</span>}
                </div>

                <div className="es-field">
                  <label htmlFor="campus-coord">Coordinator Name</label>
                  <input
                    id="campus-coord"
                    type="text"
                    placeholder="Club Lead / Student Rep"
                    value={values.coordinator}
                    aria-invalid={Boolean(errors.coordinator)}
                    onChange={(e) => {
                      setValues((v) => ({ ...v, coordinator: e.target.value }));
                      if (errors.coordinator) setErrors((err) => ({ ...err, coordinator: undefined }));
                    }}
                  />
                  {errors.coordinator && <span className="es-err">{errors.coordinator}</span>}
                </div>
              </div>

              <div className="es-form-2">
                <div className="es-field">
                  <label htmlFor="campus-email">Coordinator Email</label>
                  <input
                    id="campus-email"
                    type="email"
                    placeholder="esportsclub@college.edu"
                    value={values.email}
                    aria-invalid={Boolean(errors.email)}
                    onChange={(e) => {
                      setValues((v) => ({ ...v, email: e.target.value }));
                      if (errors.email) setErrors((err) => ({ ...err, email: undefined }));
                    }}
                  />
                  {errors.email && <span className="es-err">{errors.email}</span>}
                </div>

                <div className="es-field">
                  <label htmlFor="campus-phone">Phone / WhatsApp (Optional)</label>
                  <input
                    id="campus-phone"
                    type="tel"
                    placeholder="+91 98480 00000"
                    value={values.phone}
                    onChange={(e) => setValues((v) => ({ ...v, phone: e.target.value }))}
                  />
                </div>
              </div>

              <div className="es-form-2">
                <div className="es-field">
                  <label htmlFor="campus-teams">Expected Squads</label>
                  <input
                    id="campus-teams"
                    type="number"
                    min={4}
                    max={144}
                    value={values.expectedTeams}
                    onChange={(e) => setValues((v) => ({ ...v, expectedTeams: e.target.value }))}
                  />
                </div>

                <div className="es-field">
                  <label htmlFor="campus-date">Preferred Date (Optional)</label>
                  <input
                    id="campus-date"
                    type="date"
                    value={values.preferredDate}
                    onChange={(e) => setValues((v) => ({ ...v, preferredDate: e.target.value }))}
                  />
                </div>
              </div>

              <div className="es-field">
                <label htmlFor="campus-notes">Details / Game Format / Discord Info</label>
                <textarea
                  id="campus-notes"
                  rows={3}
                  placeholder="Share preferred game mode, round timing, student club name, or Discord server..."
                  value={values.notes}
                  aria-invalid={Boolean(errors.notes)}
                  onChange={(e) => {
                    setValues((v) => ({ ...v, notes: e.target.value }));
                    if (errors.notes) setErrors((err) => ({ ...err, notes: undefined }));
                  }}
                />
                {errors.notes && <span className="es-err">{errors.notes}</span>}
              </div>

              <div className="es-form-foot">
                <button type="submit" className="es-btn es-btn--primary" disabled={submitting}>
                  {submitting ? "Sending Request..." : "Send Campus Request"}
                </button>
                <span className="es-demo-note">
                  Delivers straight to {TARGET_EMAIL} via <code>/api/campus-request</code>.
                </span>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
