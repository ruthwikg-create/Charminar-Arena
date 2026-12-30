import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ArrowUpRight, CalendarDays, Check, Share2 } from "lucide-react";
import { TICKER_ITEMS } from "../data/tournament";
import { WordmarkFlip } from "./WordmarkFlip";

const QUALIFIER_TARGET_MS = new Date("2027-01-31T13:00:00+05:30").getTime();

function computeCountdown(now: number) {
  const diff = Math.max(0, QUALIFIER_TARGET_MS - now);
  return {
    days: String(Math.floor(diff / 86_400_000)).padStart(2, "0"),
    hours: String(Math.floor((diff / 3_600_000) % 24)).padStart(2, "0"),
    mins: String(Math.floor((diff / 60_000) % 60)).padStart(2, "0"),
    secs: String(Math.floor((diff / 1000) % 60)).padStart(2, "0"),
  };
}

export function Hero({ reducedMotion }: { reducedMotion: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  const [shared, setShared] = useState(false);
  const heroRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // GSAP entrance choreography (cleans up automatically via gsap.context)
  useEffect(() => {
    if (reducedMotion || !heroRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from(".es-gsap-in", {
        y: 22,
        opacity: 0,
        duration: 0.72,
        ease: "power3.out",
        stagger: 0.08,
        clearProps: "transform,opacity",
      });
    }, heroRef);
    return () => ctx.revert();
  }, [reducedMotion]);

  // Subtle mouse parallax via CSS custom properties
  useEffect(() => {
    if (reducedMotion) return;
    const el = heroRef.current;
    if (!el) return;

    let rafId = 0;
    let targetX = 0;
    let targetY = 0;
    let currX = 0;
    let currY = 0;

    const tick = () => {
      currX += (targetX - currX) * 0.06;
      currY += (targetY - currY) * 0.06;
      el.style.setProperty("--px", `${currX.toFixed(2)}px`);
      el.style.setProperty("--py", `${currY.toFixed(2)}px`);
      rafId = window.requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      targetX = (e.clientX / window.innerWidth - 0.5) * -14;
      targetY = (e.clientY / window.innerHeight - 0.5) * -9;
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  // Subtle floating dust specks on right rim-lit area
  useEffect(() => {
    if (reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    const specks = Array.from({ length: 20 }, (_, i) => ({
      x: 0.44 + ((i * 37) % 54) / 100,
      y: ((i * 53) % 100) / 100,
      r: 0.7 + (i % 3) * 0.5,
      vy: 0.00018 + (i % 5) * 0.00005,
      vx: (i % 2 === 0 ? 1 : -1) * (0.00004 + (i % 3) * 0.00002),
      alpha: 0.14 + (i % 4) * 0.07,
      crimson: i % 3 !== 0,
    }));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const draw = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);
      for (const s of specks) {
        s.y -= s.vy;
        s.x += s.vx;
        if (s.y < -0.02) {
          s.y = 1.02;
          s.x = 0.44 + Math.random() * 0.54;
        }
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fillStyle = s.crimson
          ? `rgba(220, 31, 58, ${s.alpha})`
          : `rgba(255, 255, 255, ${s.alpha * 0.72})`;
        ctx.fill();
      }
      rafId = window.requestAnimationFrame(draw);
    };
    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.removeEventListener("resize", resize);
      window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  const cd = computeCountdown(now);

  const handleShare = async () => {
    const shareData = {
      title: "Charminar Arena — Online Qualifier, Hyderabad · 31 Jan 2027",
      text: "Free play-from-home custom lobbies. No physical arena, no broadcast, no prize pool, no DigiLocker.",
      url: window.location.href,
    };
    try {
      if (navigator.share) await navigator.share(shareData);
      else await navigator.clipboard.writeText(`${shareData.title}\n${shareData.url}`);
    } catch {
      // Dismissed or unavailable
    }
    setShared(true);
    window.setTimeout(() => setShared(false), 1800);
  };

  return (
    <section
      id="top"
      ref={heroRef}
      className={`es-hero ${reducedMotion ? "is-reduced" : ""}`}
      aria-label="Charminar Arena online qualifier overview"
    >
      <div className="es-hero-media" aria-hidden="true">
        <div className="es-hero-parallax">
          <img
            src="/images/hero-stage-crimson.webp"
            alt=""
            width={1344}
            height={756}
            className="es-hero-img"
            decoding="async"
          />
        </div>
        <div className="es-hero-beam" />
        <canvas ref={canvasRef} className="es-hero-dust" />
        <div className="es-hero-scrim" />
      </div>

      <div className="es-hero-shell">
        <div className="es-hero-content">
          <div className="es-hero-eyebrow es-gsap-in">
            <span className="es-live-dot" aria-hidden="true" />
            <span>ONLINE · PLAY FROM HOME · HYDERABAD</span>
          </div>

          <WordmarkFlip reducedMotion={reducedMotion} />

          <p className="es-hero-subhead es-gsap-in">
            CITY QUALIFIER · HYDERABAD <span className="es-crimson">2027</span>
          </p>

          <p className="es-hero-lead es-gsap-in">
            Compete straight from home on your own setup —{" "}
            <strong>no separate arena, no live broadcast, no cash prize pool, and no DigiLocker or govt ID.</strong>{" "}
            Custom room codes drop on Discord on <strong>31 Jan 2027 · 13:00 IST</strong>.
          </p>

          <div className="es-hero-telemetry es-gsap-in">
            <div className="es-cd" role="timer" aria-live="off" aria-label="Countdown to Discord check-in">
              <div className="es-cd-unit">
                <strong>{cd.days}</strong>
                <span>d</span>
              </div>
              <span className="es-cd-sep" aria-hidden="true">:</span>
              <div className="es-cd-unit">
                <strong>{cd.hours}</strong>
                <span>h</span>
              </div>
              <span className="es-cd-sep" aria-hidden="true">:</span>
              <div className="es-cd-unit">
                <strong>{cd.mins}</strong>
                <span>m</span>
              </div>
              <span className="es-cd-sep" aria-hidden="true">:</span>
              <div className="es-cd-unit">
                <strong>{cd.secs}</strong>
                <span>s</span>
              </div>
            </div>

            <div className="es-slot-mini">
              <div className="es-slot-mini-top">
                <span>SQUADS JOINED</span>
                <strong>118 / 144</strong>
              </div>
              <div className="es-slot-track" aria-hidden="true">
                <div className="es-slot-fill" style={{ width: "82%" }} />
              </div>
            </div>
          </div>

          <div className="es-hero-actions es-gsap-in">
            <a href="#contact" className="es-btn es-btn--primary">
              <span>Register Squad</span>
              <ArrowUpRight size={16} strokeWidth={2.4} aria-hidden="true" />
            </a>
            <a href="#format" className="es-btn es-btn--ghost">
              <CalendarDays size={15} strokeWidth={2} aria-hidden="true" />
              <span>Lobby Schedule</span>
            </a>
            <button
              type="button"
              className="es-btn es-btn--icon"
              onClick={handleShare}
              aria-label={shared ? "Event link copied" : "Share event"}
            >
              {shared ? <Check size={15} aria-hidden="true" /> : <Share2 size={15} aria-hidden="true" />}
              <span>{shared ? "Copied" : "Share"}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="es-ticker" aria-hidden="true">
        <div className="es-ticker-track">
          {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, idx) => (
            <span key={`${item}-${idx}`} className="es-ticker-item">
              <span className="es-ticker-dot" />
              {item}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
