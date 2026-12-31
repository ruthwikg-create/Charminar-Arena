import { useEffect, useRef, useState } from "react";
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
  const [activeId, setActiveId] = useState<string>("");
  const [jumpWipeKey, setJumpWipeKey] = useState(0);
  const [showWipe, setShowWipe] = useState(false);
  const [session, setSession] = useState<AccountSession | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const progressRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    setSession(loadStoredSession());
  }, []);

  // Scroll-spy active section highlighter
  useEffect(() => {
    const sectionIds = ["tournaments", "format", "standings", "teams", "campus", "rules"];
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (elements.length === 0 || typeof IntersectionObserver === "undefined") return;

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: "-28% 0px -58% 0px", threshold: [0.05, 0.25, 0.5] },
    );

    elements.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const handleAnchorJump = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string,
  ) => {
    if (!href.startsWith("#")) return;
    const id = href.slice(1);
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    if (e.detail > 0) e.currentTarget.blur();
    setMenuOpen(false);
    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced && id !== "top") {
      setJumpWipeKey((k) => k + 1);
      setShowWipe(true);
      window.setTimeout(() => {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 90);
    } else {
      target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    }
  };

  // Zero-rerender scroll progress bar + obsidian glass darkening on scroll
  useEffect(() => {
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const y = window.scrollY || 0;
      const header = headerRef.current;
      const bar = progressRef.current;
      if (header) {
        header.classList.toggle("is-scrolled", y > 36);
      }
      if (bar) {
        const docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const pct = Math.min(1, Math.max(0, y / docH));
        bar.style.transform = `scaleX(${pct.toFixed(4)})`;
      }
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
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
      <header ref={headerRef} className="ca-navbar">
        <a
          href="#top"
          className="ca-navbar-brand"
          aria-label="Charminar Arena home"
          onClick={(e) => handleAnchorJump(e, "#top")}
        >
          <img
            src="/images/header-logo-crimson.webp"
            alt="Charminar Arena"
            width={1099}
            height={300}
            className="bs-header-logo"
          />
        </a>

        <nav className="ca-navbar-quick" aria-label="Primary sections">
          {[
            { id: "tournaments", label: "Events" },
            { id: "format", label: "Schedule" },
            { id: "standings", label: "Standings" },
            { id: "teams", label: "Teams" },
            { id: "campus", label: "Colleges" },
            { id: "rules", label: "Rules" },
          ].map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className={activeId === item.id ? "is-active" : undefined}
              onClick={(e) => handleAnchorJump(e, `#${item.id}`)}
            >
              {item.label}
            </a>
          ))}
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

          <a
            href="#contact"
            className="ca-oval ca-oval--solid"
            onClick={(e) => handleAnchorJump(e, "#contact")}
          >
            <span>Register</span>
            <ArrowUpRight size={14} strokeWidth={2.4} aria-hidden="true" />
          </a>
        </div>

        <span ref={progressRef} className="es-scroll-progress" aria-hidden="true" />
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
                  style={{ animationDelay: `${40 + idx * 35}ms` }}
                  className="ca-sheet-link"
                  onClick={(e) => handleAnchorJump(e, item.href)}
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

      {showWipe && (
        <div
          key={jumpWipeKey}
          className="es-jump-wipe"
          aria-hidden="true"
          onAnimationEnd={() => setShowWipe(false)}
        />
      )}
    </>
  );
}
