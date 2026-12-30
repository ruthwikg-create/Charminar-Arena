import { useEffect, useState } from "react";
import { ArrowUpRight, Menu, Shield, User, X } from "lucide-react";
import { AccountModal, loadStoredSession, type AccountSession } from "./AccountModal";

const SHEET_NAV = [
  { label: "Online Events", href: "#tournaments" },
  { label: "Format & Schedule", href: "#format" },
  { label: "Standings & Wasm Calc", href: "#standings" },
  { label: "What To Expect", href: "#transparency" },
  { label: "Teams & Rosters", href: "#teams" },
  { label: "Community", href: "#gallery" },
  { label: "Host at College", href: "#campus" },
  { label: "Rules & FAQ", href: "#rules" },
  { label: "Register Squad", href: "#contact" },
] as const;

export function Navbar({ onOpenAdmin }: { onOpenAdmin: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [session, setSession] = useState<AccountSession | null>(null);

  useEffect(() => {
    setSession(loadStoredSession());
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  return (
    <>
      <header className="ca-navbar">
        <a href="#top" className="ca-navbar-brand" aria-label="Charminar Arena home">
          <img
            src="/images/header-logo-crimson.webp"
            alt="Charminar Arena"
            width={1099}
            height={300}
            className="bs-header-logo"
          />
        </a>

        <nav className="ca-navbar-quick" aria-label="Primary sections">
          <a href="#tournaments">Events</a>
          <a href="#format">Schedule</a>
          <a href="#standings">Standings</a>
          <a href="#teams">Teams</a>
          <a href="#campus">Colleges</a>
          <a href="#rules">Rules</a>
        </nav>

        <div className="ca-navbar-actions">
          <button
            type="button"
            className="ca-oval"
            aria-label={session ? `Account: ${session.name}` : "Sign in or create account"}
            onClick={() => setAccountOpen(true)}
          >
            <User size={14} strokeWidth={2.2} aria-hidden="true" />
            <span className="ca-oval-label">{session ? session.name.split(" ")[0] : "Sign In"}</span>
          </button>

          <button
            type="button"
            className="ca-oval"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="ca-menu-sheet"
            onClick={() => setMenuOpen(true)}
          >
            <Menu size={15} strokeWidth={2.2} aria-hidden="true" />
            <span className="ca-oval-label">Menu</span>
          </button>

          <a href="#contact" className="ca-oval ca-oval--solid">
            <span>Register</span>
            <ArrowUpRight size={14} strokeWidth={2.4} aria-hidden="true" />
          </a>
        </div>
      </header>

      {menuOpen && (
        <>
          <div
            className="ca-sheet-scrim"
            aria-hidden="true"
            onClick={() => setMenuOpen(false)}
          />
          <div
            id="ca-menu-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Site menu"
            className="ca-menu-sheet"
          >
            <div className="ca-sheet-top">
              <span className="ca-sheet-eyebrow">Charminar Arena · Online Community</span>
              <button
                type="button"
                className="ca-oval"
                aria-label="Close menu"
                onClick={() => setMenuOpen(false)}
              >
                <X size={15} strokeWidth={2.2} aria-hidden="true" />
                <span>Close</span>
              </button>
            </div>

            <div className="ca-sheet-grid">
              {SHEET_NAV.map((item, idx) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="ca-sheet-link"
                  onClick={() => setMenuOpen(false)}
                >
                  <span className="ca-sheet-link-left">
                    <span className="ca-sheet-idx">0{idx + 1}</span>
                    <span>{item.label}</span>
                  </span>
                  <ArrowUpRight size={17} aria-hidden="true" />
                </a>
              ))}
              <button
                type="button"
                className="ca-sheet-link ca-sheet-admin-btn"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenAdmin();
                }}
              >
                <span className="ca-sheet-link-left">
                  <span className="ca-sheet-idx">10</span>
                  <span>Admin Panel</span>
                </span>
                <Shield size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        </>
      )}

      {accountOpen && (
        <AccountModal
          session={session}
          onSessionChange={setSession}
          onClose={() => setAccountOpen(false)}
        />
      )}
    </>
  );
}
