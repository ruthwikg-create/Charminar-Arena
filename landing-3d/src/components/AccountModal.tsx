import { useEffect, useState, type FormEvent } from "react";
import { LogOut, X } from "lucide-react";

const SESSION_KEY = "ca_account_session";
const SENDER_EMAIL = "charminararena@gmail.com";

export interface AccountSession {
  name: string;
  email: string;
  discord: string;
  mode: "signup" | "login";
  mailStatus: "sent" | "pending-smtp";
}

export function loadStoredSession(): AccountSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AccountSession;
  } catch {
    return null;
  }
}

interface AccountModalProps {
  session: AccountSession | null;
  onSessionChange: (next: AccountSession | null) => void;
  onClose: () => void;
}

export function AccountModal({ session, onSessionChange, onClose }: AccountModalProps) {
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [discord, setDiscord] = useState("");
  const [err, setErr] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    const cleanName = name.trim() || cleanEmail.split("@")[0] || "Player";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErr("Enter a valid email address.");
      return;
    }
    if (mode === "signup" && !name.trim()) {
      setErr("Enter your display name.");
      return;
    }

    setErr("");
    setSubmitting(true);
    let mailStatus: "sent" | "pending-smtp" = "pending-smtp";

    try {
      const res = await fetch("/api/auth-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          name: cleanName,
          email: cleanEmail,
          discord: discord.trim(),
        }),
      });
      if (res.ok) mailStatus = "sent";
    } catch {
      mailStatus = "pending-smtp";
    }

    const next: AccountSession = {
      name: cleanName,
      email: cleanEmail,
      discord: discord.trim(),
      mode,
      mailStatus,
    };
    try {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    onSessionChange(next);
    setSubmitting(false);
  };

  const handleLogout = () => {
    try {
      window.localStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
    onSessionChange(null);
    onClose();
  };

  return (
    <div
      className="ca-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Charminar Arena account"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ca-modal-card">
        <div className="ca-modal-top">
          <span className="es-kicker">Player Account</span>
          <button type="button" className="ca-oval" aria-label="Close account modal" onClick={onClose}>
            <X size={14} aria-hidden="true" />
            <span>Close</span>
          </button>
        </div>

        {session ? (
          <div className="es-pass">
            <div className="es-pass-head">
              <span className="es-badge es-badge--red">
                {session.mode === "signup" ? "ACCOUNT CREATED" : "SIGNED IN"}
              </span>
            </div>
            <h3 className="es-pass-squad">{session.name}</h3>
            <p className="es-pass-body">
              {session.email}
              {session.discord ? ` · ${session.discord}` : ""}
            </p>
            <p className="es-demo-note">
              {session.mailStatus === "sent"
                ? `Confirmation email sent from ${SENDER_EMAIL} to ${session.email}.`
                : `Local session saved. Once deployed to Vercel with GMAIL_APP_PASSWORD set, confirmation emails send live from ${SENDER_EMAIL}.`}
            </p>
            <div className="es-pass-actions">
              <button type="button" className="es-btn es-btn--ghost" onClick={handleLogout}>
                <LogOut size={14} aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="es-tabs es-tabs--tight" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signup"}
                className={`es-tab ${mode === "signup" ? "is-active" : ""}`}
                onClick={() => {
                  setMode("signup");
                  setErr("");
                }}
              >
                Create Account
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "login"}
                className={`es-tab ${mode === "login" ? "is-active" : ""}`}
                onClick={() => {
                  setMode("login");
                  setErr("");
                }}
              >
                Sign In
              </button>
            </div>

            <form className="es-form ca-modal-form" onSubmit={handleSubmit} noValidate>
              {mode === "signup" && (
                <div className="es-field">
                  <label htmlFor="acc-name">Player / Captain Name</label>
                  <input
                    id="acc-name"
                    type="text"
                    placeholder="Sairam Reddy"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
              )}

              <div className="es-field">
                <label htmlFor="acc-email">Email Address</label>
                <input
                  id="acc-email"
                  type="email"
                  placeholder="player@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              {mode === "signup" && (
                <div className="es-field">
                  <label htmlFor="acc-discord">Discord Handle (Optional)</label>
                  <input
                    id="acc-discord"
                    type="text"
                    placeholder="@sairam_hyd"
                    value={discord}
                    onChange={(e) => setDiscord(e.target.value)}
                  />
                </div>
              )}

              {err && <span className="es-err">{err}</span>}

              <button type="submit" className="es-btn es-btn--primary" disabled={submitting}>
                {submitting
                  ? "Sending..."
                  : mode === "signup"
                    ? "Create Account & Email"
                    : "Sign In & Notify Email"}
              </button>
              <span className="es-demo-note">
                Sends welcome / sign-in email from <strong>{SENDER_EMAIL}</strong> via <code>/api/auth-email</code>. No DigiLocker or govt ID required.
              </span>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
