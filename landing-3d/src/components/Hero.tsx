import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ChevronDown } from "lucide-react";
import { RedLightningLayer } from "./RedLightningLayer";
import { WordmarkFlip } from "./WordmarkFlip";

interface AmbientFeather {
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

interface DistantRaven {
  x: number;
  y: number;
  vx: number;
  vy: number;
  scale: number;
  flapSpeed: number;
  phase: number;
  alpha: number;
  respawnDelay: number;
}

/**
 * Minimal ultra-dark hero continuing the eclipsed blood-moon cinema palette:
 * slow counter-drifting storm clouds, subtle eclipsed blood-moon halo,
 * occasional distant raven silhouettes, drifting dark feathers, pointer micro-parallax,
 * and our huge centered continuously font-flipping CHARMINAR ARENA wordmark.
 */
export function Hero({
  reducedMotion,
  ready,
}: {
  reducedMotion: boolean;
  ready: boolean;
}) {
  const heroRef = useRef<HTMLElement | null>(null);
  const centerRef = useRef<HTMLDivElement | null>(null);
  const ambientCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // GPU-only scroll-linked parallax lift/fade on the hero wordmark as you scroll down
  useEffect(() => {
    if (reducedMotion || !heroRef.current || !centerRef.current) return;
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const hero = heroRef.current;
      const center = centerRef.current;
      if (!hero || !center) return;
      const h = Math.max(1, hero.offsetHeight);
      const p = Math.min(1, Math.max(0, window.scrollY / (h * 0.85)));
      center.style.transform = `translate3d(0, ${(-p * 64).toFixed(1)}px, 0) scale(${(1 - p * 0.08).toFixed(3)})`;
      center.style.opacity = (1 - p * 0.92).toFixed(3);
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
  }, [reducedMotion]);

  // Smooth zoom-settle as the eclipsed moon iris reveals the hero
  useEffect(() => {
    if (!ready || reducedMotion || !heroRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".es-hero-img--dark",
        { scale: 1.09 },
        { scale: 1, duration: 1.25, ease: "power3.out", clearProps: "transform" },
      );
      gsap.fromTo(
        ".es-hero-moon-wrap",
        { scale: 0.9, opacity: 0 },
        { scale: 1, opacity: 1, duration: 1.1, ease: "power2.out", clearProps: "transform,opacity" },
      );
    }, heroRef);
    return () => ctx.revert();
  }, [ready, reducedMotion]);

  // Subtle GPU-composited pointer micro-parallax on fine-pointer desktops
  useEffect(() => {
    if (reducedMotion || !heroRef.current) return;
    if (typeof window.matchMedia !== "function" || !window.matchMedia("(pointer: fine)").matches) {
      return;
    }
    const el = heroRef.current;
    let rafId = 0;
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let running = false;

    const tick = () => {
      cx += (tx - cx) * 0.06;
      cy += (ty - cy) * 0.06;
      el.style.setProperty("--px", `${cx.toFixed(2)}px`);
      el.style.setProperty("--py", `${cy.toFixed(2)}px`);
      el.style.setProperty("--mx", `${(-cx * 0.7).toFixed(2)}px`);
      el.style.setProperty("--my", `${(-cy * 0.55).toFixed(2)}px`);
      if (Math.abs(tx - cx) > 0.05 || Math.abs(ty - cy) > 0.05) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        running = false;
      }
    };

    const onMove = (e: PointerEvent) => {
      const nx = e.clientX / Math.max(1, window.innerWidth) - 0.5;
      const ny = e.clientY / Math.max(1, window.innerHeight) - 0.5;
      tx = nx * -16;
      ty = ny * -10;
      if (!running) {
        running = true;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onLeave = () => {
      tx = 0;
      ty = 0;
      if (!running) {
        running = true;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    el.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave, { passive: true });
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  // Ambient drifting feathers + 3 slow distant raven silhouettes echoing the moonlit intro
  useEffect(() => {
    if (reducedMotion) return;
    const canvas = ambientCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const crowUp = new Image();
    const crowMid = new Image();
    const crowDown = new Image();
    crowUp.src = "/images/crow-up.webp";
    crowMid.src = "/images/crow-mid.webp";
    crowDown.src = "/images/crow-down.webp";

    let logicalW = 1;
    let logicalH = 1;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.max(1, Math.floor(rect.width * dpr));
      const nextH = Math.max(1, Math.floor(rect.height * dpr));
      logicalW = Math.max(1, rect.width);
      logicalH = Math.max(1, rect.height);
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
    };
    resize();
    window.addEventListener("resize", resize);
    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);

    const w0 = logicalW || 1280;
    const h0 = logicalH || 720;

    const feathers: AmbientFeather[] = Array.from({ length: 11 }, (_, i) => ({
      x: Math.random() * w0,
      y: Math.random() * h0,
      vx: -14 - Math.random() * 20,
      vy: 12 + Math.random() * 19,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.72,
      swayPhase: Math.random() * Math.PI * 2,
      len: 6.5 + Math.random() * 8.5,
      alpha: 0.16 + (i % 3) * 0.08,
      crimson: i % 2 === 0,
    }));

    const distantRavens: DistantRaven[] = [
      {
        x: w0 * 0.18,
        y: h0 * 0.24,
        vx: 30,
        vy: -2.2,
        scale: 0.13,
        flapSpeed: 5.2,
        phase: 0.4,
        alpha: 0.34,
        respawnDelay: 0,
      },
      {
        x: w0 * 0.92,
        y: h0 * 0.34,
        vx: -24,
        vy: 1.6,
        scale: 0.11,
        flapSpeed: 4.8,
        phase: 2.1,
        alpha: 0.28,
        respawnDelay: 0,
      },
      {
        x: -120,
        y: h0 * 0.19,
        vx: 38,
        vy: 1.2,
        scale: 0.16,
        flapSpeed: 5.7,
        phase: 1.3,
        alpha: 0.38,
        respawnDelay: 3.5,
      },
    ];

    let rafId = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) * 0.001);
      last = now;
      const rectW = canvas.clientWidth;
      const rectH = canvas.clientHeight;
      if (
        rectW > 0 &&
        rectH > 0 &&
        (Math.abs(rectW - logicalW) > 0.5 || Math.abs(rectH - logicalH) > 0.5)
      ) {
        resize();
      }
      const w = logicalW;
      const h = logicalH;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.restore();

      // Slow distant ravens gliding quietly across the deep moonlit sky
      const upReady = crowUp.complete && crowUp.naturalWidth > 0;
      const midReady = crowMid.complete && crowMid.naturalWidth > 0;
      const downReady = crowDown.complete && crowDown.naturalWidth > 0;
      if (upReady && downReady) {
        const poses = midReady
          ? [crowUp, crowMid, crowDown, crowMid]
          : [crowUp, crowDown];
        for (const r of distantRavens) {
          if (r.respawnDelay > 0) {
            r.respawnDelay -= dt;
            continue;
          }
          r.x += r.vx * dt;
          r.y += (r.vy + Math.sin(now * 0.0008 + r.phase) * 3.5) * dt;
          r.phase += r.flapSpeed * dt;

          if (r.vx > 0 && r.x > w + 90) {
            r.x = -90;
            r.y = h * (0.14 + Math.random() * 0.34);
            r.respawnDelay = 2.5 + Math.random() * 5;
          } else if (r.vx < 0 && r.x < -90) {
            r.x = w + 90;
            r.y = h * (0.18 + Math.random() * 0.36);
            r.respawnDelay = 3 + Math.random() * 5.5;
          }

          const norm = ((r.phase / (Math.PI * 2)) % 1 + 1) % 1;
          const sprite = poses[Math.floor(norm * poses.length) % poses.length]!;
          const size = 260 * r.scale;

          ctx.save();
          ctx.globalAlpha = r.alpha;
          ctx.translate(r.x, r.y);
          if (r.vx < 0) ctx.scale(-1, 1);
          ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
          ctx.restore();
        }
      }

      // Subtle drifting dark and crimson feathers
      for (const f of feathers) {
        f.x += (f.vx + Math.sin(now * 0.001 + f.swayPhase) * 9) * dt;
        f.y += f.vy * dt;
        f.rot += f.vrot * dt;
        if (f.x < -28) f.x = w + 28;
        if (f.y > h + 28) f.y = -28;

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
          : `rgba(14, 11, 16, ${Math.min(0.84, f.alpha + 0.38)})`;
        ctx.fill();
        ctx.restore();
      }
      rafId = window.requestAnimationFrame(frame);
    };
    rafId = window.requestAnimationFrame(frame);

    return () => {
      ro?.disconnect();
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
        {/* Seamless looping photorealistic Charminar blood-moon video */}
        <div className="es-hero-parallax">
          {reducedMotion ? (
            <img
              src="/images/hero-itachi-real.webp"
              alt=""
              width={1344}
              height={756}
              className="es-hero-img es-hero-img--dark"
              decoding="async"
            />
          ) : (
            <video
              autoPlay
              loop
              muted
              playsInline
              preload="auto"
              poster="/images/hero-itachi-clean.webp"
              className="es-hero-img es-hero-img--dark"
            >
              <source src="/videos/hero-itachi-loop.webm" type="video/webm" />
              <source src="/videos/hero-itachi-loop.mp4" type="video/mp4" />
            </video>
          )}
        </div>

        {/* Counter-drifting obsidian storm clouds */}
        <div className="es-hero-clouds es-hero-clouds--far" />
        <div className="es-hero-clouds" />

        {/* Subtle crimson atmospheric corona behind the centered wordmark (no double moon) */}
        <div className="es-hero-moon-wrap">
          <div className="es-hero-moon-corona" />
        </div>

        {/* Branching crimson storm lightning bolts behind the logo */}
        <RedLightningLayer reducedMotion={reducedMotion} active={ready} />

        {/* Distant gliding ravens + drifting dark/crimson feathers */}
        <canvas ref={ambientCanvasRef} className="es-hero-feathers" />

        {/* Deep obsidian edge vignette & seamless bottom transition */}
        <div className="es-hero-scrim es-hero-scrim--dark" />
      </div>

      <div ref={centerRef} className="es-hero-center">
        <WordmarkFlip reducedMotion={reducedMotion} ready={ready} />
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
