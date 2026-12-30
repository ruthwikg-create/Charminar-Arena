import { useEffect, useRef, useState } from "react";
import gsap from "gsap";

interface Crow {
  x: number;
  y: number;
  vx: number;
  vy: number;
  scale: number;
  flapSpeed: number;
  phase: number;
  delay: number;
  depth: number;
  grow: number;
}

interface Feather {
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

function drawCrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  flap: number,
  heading: number,
  fill: string,
  rimColor: string,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading * 0.18);
  ctx.scale(scale, scale);

  const lift = Math.sin(flap);
  const wingY = lift * 28;
  const tipY = Math.sin(flap - 0.55) * 42;

  // Back sweeping wing with splayed feathers
  ctx.beginPath();
  ctx.moveTo(2, -3);
  ctx.quadraticCurveTo(-10, wingY * 0.55 - 18, -36, tipY - 22);
  ctx.lineTo(-46, tipY - 12);
  ctx.lineTo(-39, tipY - 6);
  ctx.lineTo(-44, tipY + 1);
  ctx.quadraticCurveTo(-24, wingY * 0.35 + 4, -8, 2);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();

  // Streamlined body, fanned tail, and sharp beak
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(13, -4);
  ctx.quadraticCurveTo(3, -8, -9, -3);
  ctx.lineTo(-27, -2);
  ctx.lineTo(-34, 2);
  ctx.lineTo(-28, 6);
  ctx.lineTo(-32, 9);
  ctx.lineTo(-21, 7);
  ctx.quadraticCurveTo(-6, 9, 9, 3);
  ctx.lineTo(14, 1);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();

  // Front sweeping wing silhouette
  ctx.beginPath();
  ctx.moveTo(6, -2);
  ctx.quadraticCurveTo(-4, wingY - 22, -24, tipY - 30);
  ctx.lineTo(-32, tipY - 22);
  ctx.lineTo(-28, tipY - 16);
  ctx.lineTo(-34, tipY - 10);
  ctx.lineTo(-22, tipY - 3);
  ctx.quadraticCurveTo(-8, wingY * 0.4 + 6, -4, 4);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();

  // Thin lunar rim highlight
  ctx.beginPath();
  ctx.moveTo(18, -1);
  ctx.quadraticCurveTo(3, -8, -12, wingY * 0.45 - 12);
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.restore();
}

function drawFeather(
  ctx: CanvasRenderingContext2D,
  f: Feather,
  fade: number,
) {
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.rot);
  const a = f.alpha * fade;
  ctx.beginPath();
  ctx.moveTo(-f.len, 0);
  ctx.quadraticCurveTo(-f.len * 0.15, -f.len * 0.34, f.len * 0.72, -f.len * 0.08);
  ctx.lineTo(f.len, 0);
  ctx.quadraticCurveTo(f.len * 0.2, f.len * 0.28, -f.len * 0.78, f.len * 0.08);
  ctx.closePath();
  ctx.fillStyle = f.crimson
    ? `rgba(195, 22, 46, ${a * 0.85})`
    : `rgba(12, 10, 14, ${Math.min(0.95, a + 0.2)})`;
  ctx.fill();
  ctx.strokeStyle = f.crimson
    ? `rgba(255, 92, 114, ${a * 0.45})`
    : `rgba(220, 31, 58, ${a * 0.3})`;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(-f.len * 0.9, 0);
  ctx.lineTo(f.len * 0.8, 0);
  ctx.stroke();
  ctx.restore();
}

/**
 * Original cinematic night-sky intro sequence:
 * crimson blood moon rises behind soft billowing dark clouds, a dramatic flock
 * of silhouetted crows sweeps across the lunar disc, and the night clears into
 * the huge centered CHARMINAR ARENA wordmark.
 */
export function ItachiIntro({
  reducedMotion,
  onDone,
}: {
  reducedMotion: boolean;
  onDone: () => void;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const exitTimerRef = useRef<number | null>(null);
  const [exiting, setExiting] = useState(false);

  const finish = () => {
    if (exitTimerRef.current !== null) return;
    setExiting(true);
    exitTimerRef.current = window.setTimeout(onDone, 400);
  };

  useEffect(() => {
    if (reducedMotion) {
      onDone();
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) {
      document.body.style.overflow = prevOverflow;
      onDone();
      return;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      document.body.style.overflow = prevOverflow;
      onDone();
      return;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        if (exitTimerRef.current !== null) return;
        setExiting(true);
        exitTimerRef.current = window.setTimeout(onDone, 360);
      },
    });

    tl.fromTo(
      ".it-moon-group",
      { scale: 0.78, opacity: 0, y: 18 },
      { scale: 1, opacity: 1, y: 0, duration: 0.95, ease: "power3.out" },
      0,
    )
      .fromTo(
        ".it-ring",
        { scale: 0.65, opacity: 0 },
        { scale: 1.18, opacity: 0.55, duration: 0.95, ease: "power2.out" },
        0.35,
      )
      .to(".it-ring", { opacity: 0, scale: 1.48, duration: 0.9, ease: "power2.in" }, 1.5)
      .fromTo(
        ".it-mist--a",
        { xPercent: -8, opacity: 0.78 },
        { xPercent: -36, opacity: 0.16, duration: 2.6, ease: "power2.inOut" },
        0.4,
      )
      .fromTo(
        ".it-mist--b",
        { xPercent: 8, opacity: 0.72 },
        { xPercent: 38, opacity: 0.14, duration: 2.6, ease: "power2.inOut" },
        0.45,
      )
      .fromTo(
        ".it-mist--c",
        { xPercent: -6, opacity: 0.52 },
        { xPercent: 20, opacity: 0, duration: 2.2, ease: "power2.inOut" },
        0.8,
      )
      .to(".it-flash", { opacity: 0.9, duration: 0.34, ease: "power2.in" }, 2.4)
      .to(".it-moon-group", { scale: 1.24, opacity: 0, duration: 0.55, ease: "power3.in" }, 2.45)
      .to(root, { opacity: 0, duration: 0.5, ease: "power2.out" }, 2.75);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const w0 = window.innerWidth;
    const h0 = window.innerHeight;

    // Wave 1 (early silhouettes gliding directly across the blood moon) + Wave 2 (burst toward lens)
    const crows: Crow[] = Array.from({ length: 34 }, (_, i) => {
      const swarmWave = i >= 16;
      const side = i % 2 === 0 ? 1 : -1;
      return {
        x: swarmWave ? w0 * (0.34 + Math.random() * 0.32) : w0 * (1.02 + (i % 7) * 0.12),
        y: swarmWave ? h0 * (0.3 + Math.random() * 0.32) : h0 * (0.2 + Math.random() * 0.44),
        vx: swarmWave
          ? side * (190 + Math.random() * 340)
          : -(310 + Math.random() * 200),
        vy: swarmWave ? -110 + Math.random() * 210 : -55 + Math.random() * 80,
        scale: swarmWave ? 0.38 + Math.random() * 0.32 : 0.62 + Math.random() * 0.48,
        flapSpeed: 8.5 + Math.random() * 6.5,
        phase: Math.random() * Math.PI * 2,
        delay: swarmWave ? 1.45 + Math.random() * 0.85 : 0.12 + i * 0.085,
        depth: swarmWave ? 1 : 0,
        grow: swarmWave ? 2.5 + Math.random() * 2.1 : 0.14,
      };
    });

    const feathers: Feather[] = Array.from({ length: 24 }, () => ({
      x: Math.random() * w0,
      y: Math.random() * h0,
      vx: -70 - Math.random() * 95,
      vy: 20 + Math.random() * 52,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 2.6,
      len: 10 + Math.random() * 14,
      alpha: 0.38 + Math.random() * 0.42,
      crimson: Math.random() > 0.48,
    }));

    let rafId = 0;
    const start = performance.now();
    let last = start;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) * 0.001);
      const t = (now - start) * 0.001;
      last = now;

      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      const featherFade = t > 2.35 ? Math.max(0, 1 - (t - 2.35) * 1.6) : 1;
      if (t > 0.25) {
        for (const f of feathers) {
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          f.rot += f.vrot * dt;
          if (f.x < -40) f.x = w + 40;
          if (f.y > h + 40) f.y = -40;
          drawFeather(ctx, f, featherFade);
        }
      }

      for (const c of crows) {
        if (t < c.delay) continue;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.scale += c.grow * dt;
        c.phase += c.flapSpeed * dt;

        const heading = Math.atan2(c.vy, Math.abs(c.vx)) * (c.vx < 0 ? -1 : 1);
        drawCrow(
          ctx,
          c.x,
          c.y,
          c.scale,
          c.phase,
          heading,
          "#040306",
          c.depth === 1 ? "rgba(220, 31, 58, 0.5)" : "rgba(255, 92, 114, 0.36)",
        );
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("resize", resize);
      window.cancelAnimationFrame(rafId);
      if (exitTimerRef.current !== null) window.clearTimeout(exitTimerRef.current);
      tl.kill();
    };
  }, [reducedMotion, onDone]);

  return (
    <div
      ref={rootRef}
      className={`it-intro ${exiting ? "is-exiting" : ""}`}
      aria-label="Opening moon, clouds, and crows reveal animation"
    >
      {/* Distant crimson blood moon with subtle soft atmospheric texture */}
      <div className="it-moon-group" aria-hidden="true">
        <div className="it-moon-halo" />
        <svg viewBox="0 0 400 400" className="it-moon-svg">
          <defs>
            <radialGradient id="it-blood-moon" cx="45%" cy="40%" r="60%">
              <stop offset="0%" stopColor="#ff4a62" />
              <stop offset="36%" stopColor="#dc1f3a" />
              <stop offset="76%" stopColor="#6f0c1a" />
              <stop offset="100%" stopColor="#210307" />
            </radialGradient>
            <filter id="it-lunar-dust" x="-10%" y="-10%" width="120%" height="120%">
              <feTurbulence type="fractalNoise" baseFrequency="0.025" numOctaves="4" seed="8" result="n" />
              <feColorMatrix type="saturate" values="0" in="n" result="g" />
              <feComponentTransfer in="g" result="c">
                <feFuncA type="linear" slope="0.24" intercept="0" />
              </feComponentTransfer>
            </filter>
            <clipPath id="it-moon-clip">
              <circle cx="200" cy="200" r="142" />
            </clipPath>
          </defs>
          <circle cx="200" cy="200" r="142" fill="url(#it-blood-moon)" />
          <g clipPath="url(#it-moon-clip)">
            <rect width="400" height="400" fill="#180206" filter="url(#it-lunar-dust)" opacity="0.68" />
          </g>
          <circle
            cx="200"
            cy="200"
            r="142"
            fill="none"
            stroke="rgba(255, 200, 208, 0.28)"
            strokeWidth="1.2"
          />
        </svg>
        <div className="it-ring" />
      </div>

      {/* Soft billowing dark cloud banks (no flat straight edges) */}
      <div className="it-mist it-mist--a" aria-hidden="true" />
      <div className="it-mist it-mist--b" aria-hidden="true" />
      <div className="it-mist it-mist--c" aria-hidden="true" />

      {/* Flock of articulated flapping crows & drifting feathers */}
      <canvas ref={canvasRef} className="it-crow-canvas" aria-hidden="true" />

      {/* Blackout curtain wipe right as crows cross the lens */}
      <div className="it-flash" aria-hidden="true" />

      <button type="button" className="it-skip" onClick={finish}>
        Skip Intro
      </button>
    </div>
  );
}
