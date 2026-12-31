"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";

interface Raven {
  x: number;
  y: number;
  vx: number;
  vy: number;
  scale: number;
  flapSpeed: number;
  phase: number;
  delay: number;
  grow: number;
  tiltJitter: number;
  alpha: number;
}

interface Feather {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  swayPhase: number;
  len: number;
  alpha: number;
  crimson: boolean;
}

function drawRealisticFeather(
  ctx: CanvasRenderingContext2D,
  f: Feather,
  fade: number,
) {
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.rot);
  const a = f.alpha * fade;
  const L = f.len;

  ctx.beginPath();
  ctx.moveTo(-L * 1.05, 0);
  ctx.bezierCurveTo(-L * 0.4, -L * 0.36, L * 0.38, -L * 0.3, L * 0.96, -L * 0.05);
  ctx.lineTo(L * 0.72, 0.02 * L);
  ctx.lineTo(L * 0.98, L * 0.09);
  ctx.bezierCurveTo(L * 0.35, L * 0.3, -L * 0.42, L * 0.28, -L * 1.05, 0);
  ctx.closePath();

  ctx.fillStyle = f.crimson
    ? `rgba(175, 18, 40, ${a * 0.88})`
    : `rgba(8, 6, 10, ${Math.min(0.95, a + 0.16)})`;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-L * 1.15, 0);
  ctx.quadraticCurveTo(0, -L * 0.04, L * 0.88, 0);
  ctx.strokeStyle = f.crimson
    ? `rgba(255, 130, 146, ${a * 0.42})`
    : `rgba(220, 31, 58, ${a * 0.26})`;
  ctx.lineWidth = 0.7;
  ctx.stroke();

  ctx.restore();
}

/**
 * 5-beat Itachi-style opening sequence (single-run, ref-guarded):
 * 1) Dark storm clouds veil & gently drift over a crimson blood moon
 * 2) Slowly the red moon becomes pitch dark in total eclipse with crimson corona
 * 3) Black photorealistic ravens fly off from the dark moon in ALL directions (360°)
 * 4) Photorealistic Charminar with Itachi look appears, holds, then disappears
 * 5) Dissolves cleanly into the dark hero stage revealing the fast font-changing logo
 */
export function AnimatedHeroSequence({
  onComplete,
  onRevealStart,
  reducedMotion = false,
}: {
  onComplete: () => void;
  onRevealStart?: () => void;
  reducedMotion?: boolean;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const exitTimerRef = useRef<number | null>(null);
  const revealFiredRef = useRef(false);

  const onCompleteRef = useRef(onComplete);
  const onRevealRef = useRef(onRevealStart);
  useEffect(() => {
    onCompleteRef.current = onComplete;
    onRevealRef.current = onRevealStart;
  }, [onComplete, onRevealStart]);

  const [exiting, setExiting] = useState(false);

  const fireReveal = () => {
    if (revealFiredRef.current) return;
    revealFiredRef.current = true;
    onRevealRef.current?.();
  };

  const skip = () => {
    if (exitTimerRef.current !== null) return;
    fireReveal();
    setExiting(true);
    exitTimerRef.current = window.setTimeout(() => onCompleteRef.current(), 220);
  };

  useEffect(() => {
    if (reducedMotion) {
      fireReveal();
      onCompleteRef.current();
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const root = rootRef.current;
    const canvas = canvasRef.current;

    if (!root || !canvas) {
      document.body.style.overflow = prevOverflow;
      fireReveal();
      onCompleteRef.current();
      return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      document.body.style.overflow = prevOverflow;
      fireReveal();
      onCompleteRef.current();
      return;
    }

    if (videoRef.current) {
      const vp = videoRef.current.play();
      if (vp && typeof vp.catch === "function") vp.catch(() => {});
    }

    const crowUp = new window.Image();
    const crowMid = new window.Image();
    const crowDown = new window.Image();
    crowUp.src = "/images/crow-up.webp";
    crowMid.src = "/images/crow-mid.webp";
    crowDown.src = "/images/crow-down.webp";

    const gsCtx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: () => {
          if (exitTimerRef.current !== null) return;
          setExiting(true);
          exitTimerRef.current = window.setTimeout(
            () => onCompleteRef.current(),
            180,
          );
        },
      });

      // Beat 1 (0.0s -> 1.85s): Storm clouds covering red moon drift gently apart
      tl.fromTo(
        ".bh-moon-group",
        { scale: 0.9, opacity: 0.92 },
        { scale: 1.0, opacity: 1, duration: 1.65, ease: "power1.out" },
        0,
      )
        .fromTo(
          ".bh-cloud-photo--left",
          { xPercent: -6, opacity: 0.92 },
          { xPercent: -34, opacity: 0.72, duration: 1.85, ease: "power2.inOut" },
          0.1,
        )
        .fromTo(
          ".bh-cloud-photo--right",
          { xPercent: 6, opacity: 0.92 },
          { xPercent: 34, opacity: 0.72, duration: 1.85, ease: "power2.inOut" },
          0.1,
        )
        .fromTo(
          ".bh-cloud-photo--top",
          { yPercent: 0, opacity: 0.78 },
          { yPercent: -24, opacity: 0.45, duration: 1.85, ease: "power2.inOut" },
          0.1,
        )

        // Beat 2 (1.80s -> 3.45s): Red moon slowly becomes pitch dark
        .fromTo(
          ".bh-eclipse-disc",
          { attr: { cx: 1080 }, opacity: 1 },
          { attr: { cx: 398 }, duration: 1.5, ease: "power2.inOut" },
          1.8,
        )
        .to(
          ".bh-moon-halo",
          { opacity: 0.16, scale: 0.88, duration: 1.35, ease: "power2.inOut" },
          1.95,
        )
        .fromTo(
          ".bh-corona",
          { scale: 0.95, opacity: 0 },
          { scale: 1.02, opacity: 1, duration: 0.65, ease: "power2.out" },
          2.85,
        )
        .fromTo(
          ".bh-mist-pulse",
          { opacity: 0, scale: 0.76 },
          { opacity: 0.82, scale: 1.22, duration: 0.52, ease: "power2.out" },
          2.98,
        )
        .to(
          ".bh-mist-pulse",
          { opacity: 0, scale: 1.48, duration: 0.85, ease: "power2.inOut" },
          3.48,
        )

        // Beat 3 (3.25s -> 4.95s): Clouds open as 360° black crows fly off from the moon
        .to(
          ".bh-cloud-photo--left",
          { xPercent: -90, opacity: 0, duration: 1.25, ease: "power3.inOut" },
          3.25,
        )
        .to(
          ".bh-cloud-photo--right",
          { xPercent: 90, opacity: 0, duration: 1.25, ease: "power3.inOut" },
          3.25,
        )
        .to(
          ".bh-cloud-photo--top",
          { yPercent: -90, opacity: 0, duration: 1.15, ease: "power3.inOut" },
          3.25,
        )
        .to(
          ".bh-moon-group",
          { opacity: 0, scale: 0.92, duration: 0.6, ease: "power2.in" },
          4.15,
        )

        // Beat 4 (4.45s -> 6.85s): Photorealistic Charminar with Itachi look appears, holds, disappears
        .fromTo(
          ".bh-charminar-reveal",
          { opacity: 0, scale: 1.08 },
          { opacity: 1, scale: 1.02, duration: 0.82, ease: "power3.out" },
          4.45,
        )
        .to(
          ".bh-charminar-reveal",
          { scale: 1.0, duration: 1.25, ease: "power1.inOut" },
          5.27,
        )
        .to(
          ".bh-charminar-reveal",
          { opacity: 0, scale: 1.06, duration: 0.72, ease: "power2.inOut" },
          6.48,
        )

        // Beat 5 (6.72s -> 7.45s): Dissolves away to reveal fast font-changing logo
        .call(fireReveal, [], 6.72)
        .to(
          ".bh-bar--top",
          { yPercent: -105, duration: 0.68, ease: "power3.inOut" },
          6.72,
        )
        .to(
          ".bh-bar--bottom",
          { yPercent: 105, duration: 0.68, ease: "power3.inOut" },
          6.72,
        )
        .to(
          ".bh-backdrop",
          { opacity: 0, duration: 0.65, ease: "power2.inOut" },
          6.78,
        );
    }, root);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
    };
    resize();
    window.addEventListener("resize", resize);

    const w0 = window.innerWidth;
    const h0 = window.innerHeight;

    const wave1: Raven[] = Array.from({ length: 28 }, (_, i) => {
      const angle = (i / 28) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
      const speed = 340 + Math.random() * 440;
      const ringRadius = 8 + Math.random() * 28;
      return {
        x: w0 / 2 + Math.cos(angle) * ringRadius,
        y: h0 / 2 + Math.sin(angle) * ringRadius,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        scale: 0.14 + Math.random() * 0.12,
        flapSpeed: 11 + Math.random() * 6,
        phase: Math.random() * Math.PI * 2,
        delay: 3.22 + (i % 14) * 0.028,
        grow: 0.72 + Math.random() * 0.6,
        tiltJitter: (Math.random() - 0.5) * 0.16,
        alpha: 0.88 + Math.random() * 0.12,
      };
    });

    const wave2: Raven[] = Array.from({ length: 20 }, (_, i) => {
      const angle = (i / 20) * Math.PI * 2 + 0.15 + (Math.random() - 0.5) * 0.24;
      const speed = 280 + Math.random() * 380;
      const ringRadius = 14 + Math.random() * 42;
      return {
        x: w0 / 2 + Math.cos(angle) * ringRadius,
        y: h0 / 2 + Math.sin(angle) * ringRadius,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        scale: 0.28 + Math.random() * 0.2,
        flapSpeed: 8.5 + Math.random() * 5,
        phase: Math.random() * Math.PI * 2,
        delay: 3.42 + (i % 10) * 0.04,
        grow: 1.3 + Math.random() * 0.9,
        tiltJitter: (Math.random() - 0.5) * 0.18,
        alpha: 0.98,
      };
    });

    const ravens: Raven[] = [...wave1, ...wave2];

    const feathers: Feather[] = Array.from({ length: 36 }, (_, i) => {
      const angle = (i / 36) * Math.PI * 2 + Math.random() * 0.3;
      const isForeground = i >= 28;
      const speed = isForeground
        ? 180 + Math.random() * 190
        : 110 + Math.random() * 200;
      return {
        x: w0 / 2,
        y: h0 / 2,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * (isForeground ? 4.4 : 3.4),
        swayPhase: Math.random() * Math.PI * 2,
        len: isForeground ? 15 + Math.random() * 9 : 8 + Math.random() * 12,
        alpha: isForeground
          ? 0.72 + Math.random() * 0.2
          : 0.52 + Math.random() * 0.32,
        crimson: i % 3 === 0,
      };
    });

    let rafId = 0;
    const start = performance.now();
    let last = start;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) * 0.001);
      const t = (now - start) * 0.001;
      last = now;

      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      if (t > 3.22 && t < 5.3) {
        const fade = t > 4.45 ? Math.max(0, 1 - (t - 4.45) * 1.25) : 1;
        for (const f of feathers) {
          f.x += (f.vx + Math.sin(t * 4 + f.swayPhase) * 24) * dt;
          f.y += f.vy * dt;
          f.vy += 32 * dt;
          f.rot += f.vrot * dt;
          drawRealisticFeather(ctx, f, fade);
        }
      }

      const upReady = crowUp.complete && crowUp.naturalWidth > 0;
      const midReady = crowMid.complete && crowMid.naturalWidth > 0;
      const downReady = crowDown.complete && crowDown.naturalWidth > 0;
      if (upReady && downReady && t < 5.5) {
        const poses = midReady
          ? [crowUp, crowMid, crowDown, crowMid]
          : [crowUp, crowDown];
        const flockFade = t > 4.7 ? Math.max(0, 1 - (t - 4.7) * 1.4) : 1;
        for (const r of ravens) {
          if (t < r.delay) continue;
          r.x += r.vx * dt;
          r.y += r.vy * dt;
          r.scale += r.grow * dt;
          r.phase += r.flapSpeed * dt;

          const norm = ((r.phase / (Math.PI * 2)) % 1 + 1) % 1;
          const sprite = poses[Math.floor(norm * poses.length) % poses.length]!;
          const size = 260 * r.scale;
          const facingLeft = r.vx < 0;
          const heading = Math.atan2(r.vy, Math.abs(r.vx));

          ctx.save();
          ctx.globalAlpha = r.alpha * flockFade;
          ctx.translate(r.x, r.y);
          if (facingLeft) ctx.scale(-1, 1);
          ctx.rotate(heading * 0.34 + r.tiltJitter);
          ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
          ctx.restore();
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("resize", resize);
      window.cancelAnimationFrame(rafId);
      if (exitTimerRef.current !== null) window.clearTimeout(exitTimerRef.current);
      gsCtx.revert();
    };
  }, [reducedMotion]);

  return (
    <div
      ref={rootRef}
      className={`bh-intro ${exiting ? "is-exiting" : ""}`}
      aria-label="Storm clouds covering a red moon turning dark, black crows flying out in all directions, Charminar appearing under the blood moon, then fading to reveal the logo"
    >
      <div className="bh-backdrop" aria-hidden="true" />

      <div className="bh-scene-camera" aria-hidden="true">
        <div className="bh-moon-group">
          <div className="bh-moon-halo" />
          <img
            src="/images/blood-moon-real.webp"
            alt=""
            width={800}
            height={800}
            className="bh-moon-photo"
            decoding="async"
          />
          <svg viewBox="0 0 800 800" className="bh-eclipse-svg">
            <defs>
              <clipPath id="bh-real-moon-clip">
                <circle cx="398" cy="400" r="258.5" />
              </clipPath>
            </defs>
            <g clipPath="url(#bh-real-moon-clip)">
              <circle
                className="bh-eclipse-disc"
                cx="1080"
                cy="400"
                r="264"
                fill="#030305"
              />
            </g>
          </svg>
          <div className="bh-corona" />
        </div>

        <div className="bh-cloud-photo bh-cloud-photo--left" />
        <div className="bh-cloud-photo bh-cloud-photo--right" />
        <div className="bh-cloud-photo bh-cloud-photo--top" />

        <div className="bh-mist-pulse" />
      </div>

      {/* Beat 4: Charminar with Itachi blood-moon look */}
      <div className="bh-charminar-reveal" aria-hidden="true">
        <video
          ref={videoRef}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          poster="/images/hero-itachi-clean.webp"
          className="bh-charminar-video"
        >
          <source src="/videos/hero-itachi-loop.webm" type="video/webm" />
          <source src="/videos/hero-itachi-loop.mp4" type="video/mp4" />
        </video>
        <div className="bh-charminar-scrim" />
      </div>

      <canvas ref={canvasRef} className="bh-crow-canvas" aria-hidden="true" />

      <div className="bh-bar bh-bar--top" aria-hidden="true" />
      <div className="bh-bar bh-bar--bottom" aria-hidden="true" />

      <button type="button" className="bh-skip" onClick={skip}>
        Skip Intro
      </button>
    </div>
  );
}
