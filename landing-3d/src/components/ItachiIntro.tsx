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

function drawRealisticFeather(ctx: CanvasRenderingContext2D, f: Feather, fade: number) {
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.rot);
  const a = f.alpha * fade;
  const L = f.len;

  // Curved natural feather vane + split tip
  ctx.beginPath();
  ctx.moveTo(-L * 1.05, 0);
  ctx.bezierCurveTo(-L * 0.4, -L * 0.36, L * 0.38, -L * 0.3, L * 0.96, -L * 0.05);
  ctx.lineTo(L * 0.72, 0.02 * L);
  ctx.lineTo(L * 0.98, L * 0.09);
  ctx.bezierCurveTo(L * 0.35, L * 0.3, -L * 0.42, L * 0.28, -L * 1.05, 0);
  ctx.closePath();

  ctx.fillStyle = f.crimson
    ? `rgba(175, 18, 40, ${a * 0.9})`
    : `rgba(8, 6, 10, ${Math.min(0.94, a + 0.16)})`;
  ctx.fill();

  // Subtle center shaft (rachis)
  ctx.beginPath();
  ctx.moveTo(-L * 1.15, 0);
  ctx.quadraticCurveTo(0, -L * 0.04, L * 0.88, 0);
  ctx.strokeStyle = f.crimson
    ? `rgba(255, 120, 138, ${a * 0.45})`
    : `rgba(220, 31, 58, ${a * 0.28})`;
  ctx.lineWidth = 0.7;
  ctx.stroke();

  ctx.restore();
}

/**
 * Photorealistic 5-beat opening reveal (single-run, ref-guarded callbacks):
 * 1) Real storm clouds split open left, right & upward
 * 2) Photorealistic crimson blood moon suddenly appears through the rift
 * 3) Exact-fit black eclipse shadow sweeps over the moon with crimson corona
 * 4) Flocking photorealistic raven sprites burst radially & fly away
 * 5) Circular crimson iris portal opens from the eclipsed moon onto the dark hero
 */
export function ItachiIntro({
  reducedMotion,
  onDone,
  onRevealStart,
}: {
  reducedMotion: boolean;
  onDone: () => void;
  onRevealStart?: () => void;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const irisCircleRef = useRef<SVGCircleElement | null>(null);
  const irisRingRef = useRef<SVGCircleElement | null>(null);
  const irisSvgRef = useRef<SVGSVGElement | null>(null);
  const exitRef = useRef<number | null>(null);
  const revealFiredRef = useRef(false);

  // Store latest callbacks in refs so parent re-renders NEVER restart the timeline
  const onDoneRef = useRef(onDone);
  const onRevealRef = useRef(onRevealStart);
  onDoneRef.current = onDone;
  onRevealRef.current = onRevealStart;

  const [exiting, setExiting] = useState(false);

  const fireReveal = () => {
    if (revealFiredRef.current) return;
    revealFiredRef.current = true;
    onRevealRef.current?.();
  };

  const skip = () => {
    if (exitRef.current !== null) return;
    fireReveal();
    setExiting(true);
    exitRef.current = window.setTimeout(() => onDoneRef.current(), 260);
  };

  useEffect(() => {
    if (reducedMotion) {
      fireReveal();
      onDoneRef.current();
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const root = rootRef.current;
    const canvas = canvasRef.current;
    const irisSvg = irisSvgRef.current;
    const irisCircle = irisCircleRef.current;
    const irisRing = irisRingRef.current;

    if (!root || !canvas || !irisSvg || !irisCircle || !irisRing) {
      document.body.style.overflow = prevOverflow;
      fireReveal();
      onDoneRef.current();
      return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      document.body.style.overflow = prevOverflow;
      fireReveal();
      onDoneRef.current();
      return;
    }

    // Load photorealistic raven sprites (preloaded in index.html)
    const crowUp = new Image();
    const crowDown = new Image();
    crowUp.src = "/images/crow-up.webp";
    crowDown.src = "/images/crow-down.webp";

    const syncIrisViewport = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      irisSvg.setAttribute("viewBox", `0 0 ${w} ${h}`);
      const cx = String(w / 2);
      const cy = String(h / 2);
      irisCircle.setAttribute("cx", cx);
      irisCircle.setAttribute("cy", cy);
      irisRing.setAttribute("cx", cx);
      irisRing.setAttribute("cy", cy);
      const rect = irisSvg.querySelector("#it-iris-bg");
      if (rect) {
        rect.setAttribute("width", String(w));
        rect.setAttribute("height", String(h));
      }
      return { w, h, maxR: Math.hypot(w, h) * 0.56 };
    };

    const dims = syncIrisViewport();
    const irisState = { r: 0 };
    const applyIris = () => {
      const rStr = irisState.r.toFixed(1);
      irisCircle.setAttribute("r", rStr);
      irisRing.setAttribute("r", rStr);
    };
    applyIris();

    // Master 5-beat cinematic timeline (runs strictly ONCE — 4.35s total)
    const tl = gsap.timeline({
      onComplete: () => {
        if (exitRef.current !== null) return;
        setExiting(true);
        exitRef.current = window.setTimeout(() => onDoneRef.current(), 120);
      },
    });

    // Beat 1 (0.12s -> 1.45s): Dense real storm clouds part open
    tl.to(".it-cloud-photo--left", { xPercent: -78, scale: 1.08, duration: 1.32, ease: "power3.inOut" }, 0.12)
      .to(".it-cloud-photo--right", { xPercent: 78, scale: 1.08, duration: 1.32, ease: "power3.inOut" }, 0.12)
      .to(".it-cloud-photo--top", { yPercent: -82, opacity: 0, duration: 1.2, ease: "power2.inOut" }, 0.16)

      // Beat 2 (0.72s -> 1.18s): Photorealistic blood moon suddenly emerges
      .fromTo(
        ".it-moon-group",
        { scale: 0.56, opacity: 0 },
        { scale: 1.04, opacity: 1, duration: 0.52, ease: "power3.out" },
        0.72,
      )
      .to(".it-moon-group", { scale: 1.0, duration: 0.35, ease: "power1.out" }, 1.24)

      // Beat 3 (1.62s -> 2.34s): Moon rapidly eclipses pitch black with burning crimson corona
      .fromTo(
        ".it-eclipse-disc",
        { attr: { cx: 1120 }, opacity: 1 },
        { attr: { cx: 398 }, duration: 0.68, ease: "power3.inOut" },
        1.62,
      )
      .to(".it-moon-glow", { opacity: 0.22, scale: 0.9, duration: 0.56, ease: "power2.in" }, 1.72)
      .fromTo(
        ".it-corona",
        { scale: 0.94, opacity: 0 },
        { scale: 1.02, opacity: 1, duration: 0.4, ease: "power2.out" },
        2.06,
      )

      // Beat 4 (2.30s -> 3.30s): Storm clouds dissolve as ravens burst outward & fly away
      .to(".it-cloud-photo", { opacity: 0, duration: 0.68, ease: "power2.out" }, 2.3)
      .to(".it-moon-group", { opacity: 0, scale: 0.92, duration: 0.34, ease: "power2.in" }, 3.24)

      // Beat 5 (3.24s -> 4.25s): Circular crimson eclipse iris expands straight into the dark Hero
      .call(fireReveal, [], 3.24)
      .to(irisRing, { opacity: 0.92, duration: 0.12 }, 3.24)
      .to(
        irisState,
        {
          r: dims.maxR,
          duration: 0.96,
          ease: "power3.inOut",
          onUpdate: applyIris,
        },
        3.26,
      )
      .to(irisRing, { opacity: 0, duration: 0.32 }, 3.88);

    // Canvas photorealistic ravens & tumbling feathers
    const resize = () => {
      syncIrisViewport();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const w0 = window.innerWidth;
    const h0 = window.innerHeight;

    // 36 staggered photorealistic ravens bursting from behind the black eclipsed moon
    const ravens: Raven[] = Array.from({ length: 36 }, (_, i) => {
      const angle = (i / 36) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;
      const speed = 320 + Math.random() * 440;
      const ringRadius = 12 + Math.random() * 42;
      return {
        x: w0 / 2 + Math.cos(angle) * ringRadius,
        y: h0 / 2 + Math.sin(angle) * ringRadius,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.72 - 48,
        scale: 0.2 + Math.random() * 0.22,
        flapSpeed: 8.5 + Math.random() * 6.5,
        phase: Math.random() * Math.PI * 2,
        delay: 2.34 + (i % 12) * 0.045,
        grow: 0.95 + Math.random() * 0.9,
        tiltJitter: (Math.random() - 0.5) * 0.16,
      };
    });

    const feathers: Feather[] = Array.from({ length: 30 }, (_, i) => {
      const angle = (i / 30) * Math.PI * 2 + Math.random() * 0.35;
      const speed = 130 + Math.random() * 210;
      return {
        x: w0 / 2,
        y: h0 / 2,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.78,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 3.8,
        swayPhase: Math.random() * Math.PI * 2,
        len: 10 + Math.random() * 14,
        alpha: 0.58 + Math.random() * 0.32,
        crimson: Math.random() > 0.5,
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

      if (t > 2.32) {
        const fade = t > 3.55 ? Math.max(0, 1 - (t - 3.55) * 1.45) : 1;
        for (const f of feathers) {
          f.x += (f.vx + Math.sin(t * 4 + f.swayPhase) * 24) * dt;
          f.y += f.vy * dt;
          f.vy += 38 * dt;
          f.rot += f.vrot * dt;
          drawRealisticFeather(ctx, f, fade);
        }
      }

      const upReady = crowUp.complete && crowUp.naturalWidth > 0;
      const downReady = crowDown.complete && crowDown.naturalWidth > 0;
      if (upReady && downReady) {
        for (const r of ravens) {
          if (t < r.delay) continue;
          r.x += r.vx * dt;
          r.y += r.vy * dt;
          r.scale += r.grow * dt;
          r.phase += r.flapSpeed * dt;

          const wave = Math.sin(r.phase);
          const sprite = wave >= 0 ? crowUp : crowDown;
          // Smooth vertical body shear gives natural 3D wingbeat feel between real poses
          const flapStretch = 0.86 + Math.abs(wave) * 0.22;
          const size = 260 * r.scale;
          const facingLeft = r.vx < 0;
          const heading = Math.atan2(r.vy, Math.abs(r.vx));

          ctx.save();
          ctx.translate(r.x, r.y);
          if (facingLeft) ctx.scale(-1, 1);
          ctx.rotate(heading * 0.32 + r.tiltJitter);
          ctx.scale(1, flapStretch);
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
      if (exitRef.current !== null) window.clearTimeout(exitRef.current);
      tl.kill();
    };
  }, [reducedMotion]);

  return (
    <div
      ref={rootRef}
      className={`it-intro it-intro--transparent ${exiting ? "is-exiting" : ""}`}
      aria-label="Storm clouds parting to reveal a crimson blood moon turning black with flying ravens"
    >
      {/* Iris cutout mask expanding from the eclipsed moon into the dark hero */}
      <svg ref={irisSvgRef} className="it-iris-svg" aria-hidden="true">
        <defs>
          <mask id="it-iris-mask">
            <rect id="it-iris-bg" x="0" y="0" width="100%" height="100%" fill="#ffffff" />
            <circle ref={irisCircleRef} cx="50%" cy="50%" r="0" fill="#000000" />
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="#030305"
          mask="url(#it-iris-mask)"
        />
        <circle
          ref={irisRingRef}
          cx="50%"
          cy="50%"
          r="0"
          fill="none"
          stroke="#dc1f3a"
          strokeWidth="3"
          opacity="0"
        />
      </svg>

      {/* Photorealistic blood moon + exact pixel-matched total-eclipse black disc */}
      <div className="it-moon-group" aria-hidden="true">
        <div className="it-moon-halo it-moon-glow" />
        <img
          src="/images/blood-moon-real.webp"
          alt=""
          width={800}
          height={800}
          className="it-moon-photo"
          decoding="async"
        />
        <svg viewBox="0 0 800 800" className="it-eclipse-svg">
          <defs>
            <clipPath id="it-real-moon-clip">
              <circle cx="398" cy="400" r="258.5" />
            </clipPath>
          </defs>
          <g clipPath="url(#it-real-moon-clip)">
            <circle className="it-eclipse-disc" cx="1120" cy="400" r="264" fill="#030305" />
          </g>
        </svg>
        <div className="it-corona" />
      </div>

      {/* Real dark storm cloud photographic curtains that open left, right, and upward */}
      <div className="it-cloud-photo it-cloud-photo--left" aria-hidden="true" />
      <div className="it-cloud-photo it-cloud-photo--right" aria-hidden="true" />
      <div className="it-cloud-photo it-cloud-photo--top" aria-hidden="true" />

      {/* Photorealistic raven flock & natural drifting feathers */}
      <canvas ref={canvasRef} className="it-crow-canvas" aria-hidden="true" />

      <button type="button" className="it-skip" onClick={skip}>
        Skip Intro
      </button>
    </div>
  );
}
