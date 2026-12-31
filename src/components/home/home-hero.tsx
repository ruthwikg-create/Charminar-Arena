"use client";

import "@/styles/blood-hero.css";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, ChevronDown, Gamepad2, Menu, RotateCcw, X } from "lucide-react";
import { AnimatedHeroSequence } from "@/components/home/animated-hero-sequence";
import { RedLightningCanvas } from "@/components/home/red-lightning-canvas";
import { playSfx } from "@/lib/sound";
import type { SiteBranding } from "@/lib/site-branding-shared";

export interface HomeArena {
  slug: string;
  label: string;
  /** Page colour for this arena — overridden locally to dried-blood crimson shades. */
  accent: string;
}

export interface HomeNavItem {
  label: string;
  href: string;
}

const ACCENT_PALETTE = ["#9e1424", "#b91c2c", "#8b0f1e", "#a61426"];
const DEFAULT_ARENA: HomeArena = {
  slug: "bgmi",
  label: "BGMI",
  accent: ACCENT_PALETTE[0]!,
};
const FALLBACK_ARENAS: HomeArena[] = [
  DEFAULT_ARENA,
  { slug: "free-fire-max", label: "Free Fire MAX", accent: ACCENT_PALETTE[1]! },
  { slug: "farlight-84", label: "Farlight 84", accent: ACCENT_PALETTE[2]! },
  { slug: "cod-mobile", label: "CODM", accent: ACCENT_PALETTE[3]! },
];
const MY_GAMES_KEY = "ca-my-games-v1";
/** Fired after a local write so every subscriber re-reads the store. */
const MY_GAMES_EVENT = "ca:my-games";
const EMPTY_MY_GAMES: string[] = [];
const EASE: [number, number, number, number] = [0.2, 0.8, 0.2, 1];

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

/** Persisted "My Games" ids, kept as an external store so writes are observable. */
let snapshotRaw: string | null = null;
let snapshotValue: string[] = EMPTY_MY_GAMES;

function getMyGamesSnapshot(): string[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(MY_GAMES_KEY);
  } catch {
    raw = null;
  }
  if (raw === snapshotRaw) return snapshotValue;
  snapshotRaw = raw;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    snapshotValue = Array.isArray(parsed)
      ? parsed.filter((s): s is string => typeof s === "string")
      : EMPTY_MY_GAMES;
  } catch {
    snapshotValue = EMPTY_MY_GAMES;
  }
  return snapshotValue;
}

function subscribeMyGames(onChange: () => void): () => void {
  window.addEventListener(MY_GAMES_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(MY_GAMES_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function writeMyGames(next: string[]): void {
  try {
    window.localStorage.setItem(MY_GAMES_KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable — subscribers still update from the in-memory event.
  }
  window.dispatchEvent(new Event(MY_GAMES_EVENT));
}

/** Reactive reduced-motion flag (SSR-safe). */
function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => true,
  );
}

/**
 * Photorealistic crimson-eclipse home hero featuring Charminar under a colossal
 * blood moon with drifting storm clouds, ambient photorealistic ravens, and a
 * 5-beat iris opening sequence.
 */
export function HomeHero({
  branding,
  navItems = [],
  games = [],
  clerkEnabled = false,
  isSignedIn = false,
  playerHandle = null,
  isAdmin = false,
  activeCountsByGame = {},
}: {
  branding: SiteBranding;
  navItems?: HomeNavItem[];
  games?: HomeArena[];
  clerkEnabled?: boolean;
  isSignedIn?: boolean;
  playerHandle?: string | null;
  isAdmin?: boolean;
  activeCountsByGame?: Record<string, number>;
}) {
  const profileHref = playerHandle
    ? `/players/${playerHandle}?edit=1`
    : "/players";

  // Keep pill accents locked to the cohesive dried-blood crimson palette
  const arenas =
    games.length > 0
      ? games.map((g, i) => ({
          slug: g.slug,
          label: g.label,
          accent: ACCENT_PALETTE[i % ACCENT_PALETTE.length]!,
        }))
      : FALLBACK_ARENAS;
  const labelBySlug = new Map(arenas.map((a) => [a.slug, a.label]));
  const fallbackArena = arenas[0] ?? DEFAULT_ARENA;

  const reduced = usePrefersReducedMotion();
  const initialSlug =
    arenas.find((a) => (activeCountsByGame[a.slug] ?? 0) > 0)?.slug ??
    fallbackArena.slug;
  const activeSlug = initialSlug;
  const myGames = useSyncExternalStore(
    subscribeMyGames,
    getMyGamesSnapshot,
    () => EMPTY_MY_GAMES,
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const heroRef = useRef<HTMLElement | null>(null);
  const centerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const ambientCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // GPU-only scroll-linked parallax lift & fade on the wordmark as you scroll past the hero
  useEffect(() => {
    if (reduced || !heroRef.current || !centerRef.current) return;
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
  }, [reduced]);

  const [introKey, setIntroKey] = useState(0);
  const [showSequence, setShowSequence] = useState(true);
  const [heroReady, setHeroReady] = useState(false);

  const effectiveShowSequence = !reduced && showSequence;
  const effectiveHeroReady = reduced || heroReady;

  const activeArena =
    arenas.find((a) => a.slug === activeSlug) ?? fallbackArena;

  // Ensure background hero loop starts smoothly on reveal / hydration
  useEffect(() => {
    if (reduced || !videoRef.current) return;
    const p = videoRef.current.play();
    if (p && typeof p.catch === "function") p.catch(() => {});
  }, [reduced, effectiveHeroReady]);

  // Own transparent nav replaces the global header on the home route only.
  useEffect(() => {
    document.body.classList.add("ca-home-route");
    return () => document.body.classList.remove("ca-home-route");
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Subtle GPU-composited pointer micro-parallax on fine-pointer desktops
  useEffect(() => {
    if (reduced || !heroRef.current) return;
    if (
      typeof window.matchMedia !== "function" ||
      !window.matchMedia("(pointer: fine)").matches
    ) {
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
  }, [reduced]);

  // Ambient drifting feathers + slow distant photorealistic ravens gliding across the sky
  useEffect(() => {
    if (reduced) return;
    const canvas = ambientCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const crowUp = new window.Image();
    const crowMid = new window.Image();
    const crowDown = new window.Image();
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
      vx: -14 - Math.random() * 18,
      vy: 11 + Math.random() * 18,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.72,
      swayPhase: Math.random() * Math.PI * 2,
      len: 6.5 + Math.random() * 8.5,
      alpha: 0.18 + (i % 3) * 0.08,
      crimson: i % 2 === 0,
    }));

    const distantRavens: DistantRaven[] = [
      {
        x: w0 * 0.16,
        y: h0 * 0.22,
        vx: 30,
        vy: -2.0,
        scale: 0.15,
        flapSpeed: 5.2,
        phase: 0.4,
        alpha: 0.46,
        respawnDelay: 0,
      },
      {
        x: w0 * 0.9,
        y: h0 * 0.32,
        vx: -24,
        vy: 1.5,
        scale: 0.12,
        flapSpeed: 4.8,
        phase: 2.1,
        alpha: 0.38,
        respawnDelay: 0,
      },
      {
        x: -110,
        y: h0 * 0.18,
        vx: 36,
        vy: 1.1,
        scale: 0.17,
        flapSpeed: 5.6,
        phase: 1.3,
        alpha: 0.48,
        respawnDelay: 3.2,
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
          r.y += (r.vy + Math.sin(now * 0.0008 + r.phase) * 3.2) * dt;
          r.phase += r.flapSpeed * dt;

          if (r.vx > 0 && r.x > w + 90) {
            r.x = -90;
            r.y = h * (0.14 + Math.random() * 0.32);
            r.respawnDelay = 2.6 + Math.random() * 4.8;
          } else if (r.vx < 0 && r.x < -90) {
            r.x = w + 90;
            r.y = h * (0.18 + Math.random() * 0.34);
            r.respawnDelay = 3 + Math.random() * 5.2;
          }

          const norm = ((r.phase / (Math.PI * 2)) % 1 + 1) % 1;
          const sprite = poses[Math.floor(norm * poses.length) % poses.length]!;
          const size = 265 * r.scale;

          ctx.save();
          ctx.globalAlpha = r.alpha;
          ctx.translate(r.x, r.y);
          if (r.vx < 0) ctx.scale(-1, 1);
          ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
          ctx.restore();
        }
      }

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
          : `rgba(12, 9, 14, ${Math.min(0.84, f.alpha + 0.36)})`;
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
  }, [reduced]);

  const persistMyGames = (next: string[]) => {
    writeMyGames(next);
  };

  const closeAll = () => {
    setMenuOpen(false);
    setDrawerOpen(false);
  };

  const logoSrc =
    !branding.logoUrl ||
    branding.logoUrl === "/img/logo.png" ||
    branding.logoUrl === "/img/charminar-gold.png"
      ? "/img/charminar-red.png"
      : branding.logoUrl;

  const handleRevealStart = () => {
    setHeroReady(true);
  };

  const handleSequenceComplete = () => {
    setHeroReady(true);
    setShowSequence(false);
  };

  const handleReplayIntro = () => {
    if (reduced) return;
    window.scrollTo({ top: 0, behavior: "instant" });
    setHeroReady(false);
    setIntroKey((k) => k + 1);
    setShowSequence(true);
  };

  return (
    <>
      {/* 5-beat photorealistic eclipse & raven opening sequence */}
      {effectiveShowSequence && (
        <AnimatedHeroSequence
          key={introKey}
          onRevealStart={handleRevealStart}
          onComplete={handleSequenceComplete}
          reducedMotion={reduced}
        />
      )}

      {/* Main photorealistic hero section */}
      <section
        ref={heroRef}
        className="blood-hero relative w-full"
        style={{ "--accent": activeArena.accent } as CSSProperties}
      >
        <div
          className={`blood-hero-stage relative ${effectiveHeroReady && !reduced ? "is-entering" : ""}`}
        >
          {/* Full-bleed seamless photorealistic Charminar blood-moon video loop */}
          <div className="blood-hero-media" aria-hidden="true">
            <div className="blood-hero-parallax">
              {reduced ? (
                <Image
                  src="/images/hero-itachi-real.webp"
                  alt=""
                  fill
                  priority
                  sizes="100vw"
                  className="blood-hero-img"
                />
              ) : (
                <video
                  ref={videoRef}
                  autoPlay
                  loop
                  muted
                  playsInline
                  preload="auto"
                  poster="/images/hero-itachi-clean.webp"
                  className="blood-hero-video"
                >
                  <source
                    src="/videos/hero-itachi-loop.webm"
                    type="video/webm"
                  />
                  <source src="/videos/hero-itachi-loop.mp4" type="video/mp4" />
                </video>
              )}
            </div>

            <div className="blood-hero-clouds" />
            <RedLightningCanvas
              reducedMotion={reduced}
              active={effectiveHeroReady}
            />
            <canvas ref={ambientCanvasRef} className="blood-hero-ambient" />
            <div className="blood-hero-scrim" />
          </div>

          {/* Clean minimal nav */}
          <nav className="blood-nav fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-6 py-4 md:px-12 md:py-5">
            <Link
              href="/"
              aria-label={`${branding.siteName} home`}
              className="flex items-center gap-3 group"
            >
              <Image
                src={logoSrc}
                alt=""
                width={32}
                height={32}
                className="blood-logo-icon"
              />
              <span className="blood-brand-text">{branding.siteName}</span>
            </Link>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                className="blood-nav-btn"
                aria-label="Menu"
                onClick={() => {
                  void playSfx("click");
                  setMenuOpen(true);
                }}
              >
                <Menu className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                className="blood-nav-btn"
                aria-label={`My games, ${myGames.length} saved`}
                onClick={() => {
                  void playSfx("click");
                  setDrawerOpen(true);
                }}
              >
                <Gamepad2 className="w-4 h-4" aria-hidden="true" />
                {myGames.length > 0 && (
                  <span className="blood-badge">{myGames.length}</span>
                )}
              </button>

              <Link
                href={`/tournaments?game=${activeSlug}`}
                onClick={() => void playSfx("navigate")}
                className="blood-nav-cta"
              >
                Register
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </nav>

          {/* Forged obsidian Charminar eclipse crest + Cinzel title lockup over subtle blood moon */}
          <div ref={centerRef} className="blood-hero-center">
            <div
              className={`bh-crest-stage ${effectiveHeroReady ? "is-revealed" : ""} ${reduced ? "is-reduced" : ""}`}
            >
              <div className="bh-logo-moon-wrap" aria-hidden="true">
                <img
                  src="/images/blood-moon-real.webp"
                  alt=""
                  width={800}
                  height={800}
                  className="bh-logo-moon"
                  decoding="async"
                />
              </div>
              <div className="bh-logo-aura bh-logo-aura--wide" aria-hidden="true" />
              <div className="bh-logo-aura bh-logo-aura--core" aria-hidden="true" />

              <Image
                src="/images/charminar-eclipse-crest.webp"
                alt=""
                width={701}
                height={720}
                priority
                className="bh-crest-img"
              />

              <h1 className="bh-crest-title">
                <span className="bh-crest-l1">CHARMINAR</span>
                <span className="bh-crest-rule" aria-hidden="true">
                  <span className="bh-crest-diamond" />
                </span>
                <span className="bh-crest-l2">ARENA</span>
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              window.scrollTo({ top: window.innerHeight, behavior: "smooth" })
            }
            className="blood-scroll-cue"
            aria-label="Scroll to tournaments"
          >
            <ChevronDown className="w-5 h-5" aria-hidden="true" />
          </button>

          {/* Subtle Replay Intro control */}
          {!reduced && (
            <button
              type="button"
              onClick={handleReplayIntro}
              className="blood-replay-btn"
              aria-label="Replay eclipse intro"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Replay
            </button>
          )}
        </div>

        {/* Menu — full dark sheet from the top */}
        <AnimatePresence>
          {menuOpen ? (
            <>
              <motion.div
                key="menu-scrim"
                className="fixed inset-0 z-[70] bg-black/70"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                onClick={closeAll}
              />
              <motion.div
                key="menu-sheet"
                role="dialog"
                aria-modal="true"
                aria-label="Menu"
                className="fixed inset-x-0 top-0 z-[71] border-b border-white/10 bg-[#0b0b0b] px-6 pb-10 pt-6 md:px-12"
                initial={{ y: "-100%" }}
                animate={{ y: 0 }}
                exit={{ y: "-100%" }}
                transition={{ duration: 0.5, ease: EASE }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-[0.4em] text-[var(--pearl)]">
                    Menu
                  </span>
                  <button
                    type="button"
                    className="ca-menu-oval ca-oval--onDark"
                    aria-label="Close menu"
                    onClick={closeAll}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-8 grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
                  {navItems.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => {
                        void playSfx("navigate");
                        closeAll();
                      }}
                      className="flex items-center justify-between border-b border-white/10 py-4 text-2xl font-semibold tracking-[-0.02em] text-[var(--pearl)] transition-colors hover:text-[var(--accent)]"
                    >
                      {item.label}
                      <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
                    </Link>
                  ))}
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  {clerkEnabled ? (
                    <>
                      <Link
                        href="/my-matches"
                        onClick={() => {
                          void playSfx("navigate");
                          closeAll();
                        }}
                        className="ca-pill"
                      >
                        My Matches
                      </Link>
                      {isSignedIn ? (
                        <Link
                          href={profileHref}
                          onClick={() => {
                            void playSfx("navigate");
                            closeAll();
                          }}
                          className="ca-pill border-[#dc1f3a] text-[#f2eef0] hover:bg-[#dc1f3a] hover:text-white"
                        >
                          Edit Profile
                        </Link>
                      ) : (
                        <>
                          <Link
                            href="/sign-in"
                            onClick={() => {
                              void playSfx("navigate");
                              closeAll();
                            }}
                            className="ca-pill"
                          >
                            Sign In
                          </Link>
                          <Link
                            href="/sign-up"
                            onClick={() => {
                              void playSfx("navigate");
                              closeAll();
                            }}
                            className="ca-pill"
                          >
                            Sign Up
                          </Link>
                        </>
                      )}
                    </>
                  ) : null}
                  {isSignedIn && isAdmin ? (
                    <Link
                      href="/admin"
                      onClick={() => {
                        void playSfx("navigate");
                        closeAll();
                      }}
                      className="ca-pill border-[#dc1f3a] text-[#f2eef0] hover:bg-[#dc1f3a] hover:text-white"
                    >
                      Admin Dashboard
                    </Link>
                  ) : null}
                  <Link
                    href={`/tournaments?game=${activeSlug}`}
                    onClick={() => {
                      void playSfx("navigate");
                      closeAll();
                    }}
                    className="ca-pill ca-pill--solid"
                  >
                    Register
                  </Link>
                </div>
              </motion.div>
            </>
          ) : null}
        </AnimatePresence>

        {/* Drawer — My Games */}
        <AnimatePresence>
          {drawerOpen ? (
            <>
              <motion.div
                key="drawer-scrim"
                className="fixed inset-0 z-[70] bg-black/70"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                onClick={closeAll}
              />
              <motion.aside
                key="drawer"
                role="dialog"
                aria-modal="true"
                aria-label="My Games"
                className="fixed right-0 top-0 z-[71] flex h-full w-[min(420px,92vw)] flex-col border-l border-white/10 bg-[#0b0b0b] p-6"
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={{ duration: 0.5, ease: EASE }}
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.4em] text-[var(--pearl)]">
                    My Games
                  </h2>
                  <button
                    type="button"
                    className="ca-menu-oval ca-oval--onDark"
                    aria-label="Close my games"
                    onClick={closeAll}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {myGames.length === 0 ? (
                  <p className="mt-8 text-lg text-[var(--pearl)]">
                    Nothing here yet. Pick your arena.
                  </p>
                ) : (
                  <ul className="mt-8 flex flex-col gap-4">
                    {myGames.map((slug) => (
                      <li
                        key={slug}
                        className="flex items-center justify-between gap-4 border-b border-white/10 pb-4"
                      >
                        <span className="text-lg font-semibold text-[var(--pearl)]">
                          {labelBySlug.get(slug) ?? slug}
                        </span>
                        <Link
                          href={`/tournaments?game=${slug}`}
                          onClick={closeAll}
                          className="ca-pill shrink-0"
                        >
                          Register
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}

                {myGames.length > 0 ? (
                  <button
                    type="button"
                    className="mt-auto self-start text-xs font-semibold uppercase tracking-[0.2em] text-[var(--pearl)]/70 transition-colors hover:text-[var(--accent)]"
                    onClick={() => persistMyGames([])}
                  >
                    Clear
                  </button>
                ) : null}
              </motion.aside>
            </>
          ) : null}
        </AnimatePresence>
      </section>
    </>
  );
}
