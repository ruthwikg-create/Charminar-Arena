import { useState } from "react";
import { RotateCcw } from "lucide-react";

export function Footer({
  onOpenAdmin,
  onReplayIntro,
}: {
  onOpenAdmin: () => void;
  onReplayIntro: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
    } catch {
      // Visual confirmation even without clipboard permission
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <footer className="es-footer">
      <div className="es-footer-inner">
        <div className="es-footer-brand">
          <img
            src="/images/footer-logo-crimson.webp"
            alt="Charminar Arena"
            width={600}
            height={634}
            loading="lazy"
            decoding="async"
            className="es-footer-logo"
          />
          <p className="es-footer-addr">
            Online play-from-home community tournaments · Hyderabad. No separate arena, no broadcast, no prize pool, no ID check.
          </p>
        </div>

        <nav className="es-footer-cols" aria-label="Footer navigation">
          <div>
            <h4>Circuit</h4>
            <a href="#tournaments">Online Events</a>
            <a href="#format">Lobby Schedule</a>
            <a href="#standings">Standings &amp; Wasm</a>
            <a href="#transparency">What To Expect</a>
          </div>
          <div>
            <h4>Players</h4>
            <a href="#teams">Teams &amp; Rosters</a>
            <a href="#campus">Host at College</a>
            <a href="#rules">Simple Rules</a>
            <a href="#contact">Join Lobby</a>
          </div>
          <div>
            <h4>Community</h4>
            <a href="mailto:charminararena@gmail.com">charminararena@gmail.com</a>
            <a href="https://discord.com" target="_blank" rel="noopener noreferrer">Discord</a>
            <a href="https://instagram.com" target="_blank" rel="noopener noreferrer">Instagram</a>
            <button type="button" className="ca-foot-admin" onClick={onOpenAdmin}>
              Admin Panel
            </button>
          </div>
        </nav>
      </div>

      <div className="es-footer-base">
        <span>© 2027 Charminar Arena · Free Online Community Hub</span>
        <div className="ca-foot-base-actions">
          <button type="button" className="ca-foot-replay" onClick={onReplayIntro}>
            <RotateCcw size={12} strokeWidth={2.2} aria-hidden="true" />
            <span>Replay Intro</span>
          </button>
          <button type="button" className="ca-foot-copy" onClick={copyUrl}>
            {copied ? "Link Copied" : "Share Tournament Link"}
          </button>
        </div>
      </div>
    </footer>
  );
}
