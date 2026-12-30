import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ChevronDown } from "lucide-react";
import { WordmarkFlip } from "./WordmarkFlip";

interface AmbientFeather {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  len: number;
  alpha: number;
  crimson: boolean;
}

/**
 * Minimal ultra-dark hero blending subtle storm clouds, distant blood-moon aura,
 * drifting dark feathers, and our huge centered continuously font-flipping
 * CHARMINAR ARENA wordmark.
 */
export function Hero({
  reducedMotion,
  ready,
}: {
  reducedMotion: boolean;
  ready: boolean;
}) {
  const heroRef = useRef<HTMLElement | null>(null);
  const featherCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Smooth zoom-settle as the eclipsed moon iris reveals the hero
  useEffect(() => {
    if (!ready || reducedMotion || !heroRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".es-hero-img--dark",
        { scale: 1.08 },
        { scale: 1, duration: 1.15, ease: "power3.out", clearProps: "transform" },
      );
      gsap.fromTo(
        ".es-flip-wrap--hero",
        { scale: 0.88, opacity: 0 },
        { scale: 1, opacity: 1, duration: 0.9, ease: "power3.out", clearProps: "transform,opacity" },
      );
    }, heroRef);
    return () => ctx.revert();
  }, [ready, reducedMotion]);

  // Subtle ambient slow-drifting feathers echoing the Itachi night intro
  useEffect(() => {
    if (reducedMotion) return;
    const canvas = featherCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const w0 = canvas.clientWidth || 1280;
    const h0 = canvas.clientHeight || 720;
    const feathers: AmbientFeather[] = Array.from({ length: 10 }, (_, i) => ({
      x: Math.random() * w0,
      y: Math.random() * h0,
      vx: -18 - Math.random() * 24,
      vy: 14 + Math.random() * 22,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.8,
      len: 7 + Math.random() * 8,
      alpha: 0.2 + (i % 3) * 0.1,
      crimson: i % 2 === 0,
    }));

    let rafId = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) * 0.001);
      last = now;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      for (const f of feathers) {
        f.x += (f.vx + Math.sin(now * 0.001 + f.rot) * 8) * dt;
        f.y += f.vy * dt;
        f.rot += f.vrot * dt;
        if (f.x < -24) f.x = w + 24;
        if (f.y > h + 24) f.y = -24;

        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        ctx.beginPath();
        ctx.moveTo(-f.len, 0);
        ctx.quadraticCurveTo(0, -f.len * 0.3, f.len, -f.len * 0.05);
        ctx.quadraticCurveTo(0, f.len * 0.28, -f.len, 0);
        ctx.closePath();
        ctx.fillStyle = f.crimson
          ? `rgba(185, 22, 46, ${f.alpha})`
          : `rgba(20, 18, 24, ${Math.min(0.85, f.alpha + 0.35)})`;
        ctx.fill();
        ctx.restore();
      }
      rafId = window.requestAnimationFrame(frame);
    };
    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.removeEventListener("resize", resize);
      window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  return (
    <section
      id="top"
      ref={heroRef}
      className={`es-hero es-hero--minimal ${reducedMotion ? "is-reduced" : ""}`}
      aria-label="Charminar Arena"
    >
      <div className="es-hero-media" aria-hidden="true">
        {/* Ultra-dark hero competitor plate */}
        <div className="es-hero-parallax">
          <img
            src="/images/hero-stage-crimson.webp"
            alt=""
            width={1344}
            height={756}
            className="es-hero-img es-hero-img--dark"
            decoding="async"
          />
        </div>
        {/* Very subtle moody storm-cloud & blood-moon silhouette ambiance behind the name */}
        <div className="es-hero-clouds" />
        <img
          src="/images/blood-moon-real.webp"
          alt=""
          width={800}
          height={800}
          className="es-hero-moon-echo"
          decoding="async"
        />
        <canvas ref={featherCanvasRef} className="es-hero-feathers" />
        <div className="es-hero-scrim es-hero-scrim--dark" />
      </div>

      <div className="es-hero-center">
        <WordmarkFlip reducedMotion={reducedMotion} />
      </div>

      <a
        href="#tournaments"
        className="es-scroll-cue"
        aria-label="Scroll to tournaments"
      >
        <ChevronDown size={22} strokeWidth={1.6} aria-hidden="true" />
      </a>
    </section>
  );
}
