"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, ChevronDown, Gamepad2, Menu, X } from "lucide-react";
import { InkBlobs } from "@/components/home/ink-blobs";
import { CharminarLogo } from "@/components/ui/charminar-logo";
import { playSfx } from "@/lib/sound";
import type { SiteBranding } from "@/lib/site-branding-shared";

gsap.registerPlugin(useGSAP, ScrollTrigger);

export interface HomeArena {
  slug: string;
  label: string;
  /** Page colour for this arena — one of the logo's golds. */
  accent: string;
}

export interface HomeNavItem {
  label: string;
  href: string;
}

const ACCENT_PALETTE = ["#f0a02c", "#f8bf59", "#dc8424", "#e8a54a"];
const DEFAULT_ARENA: HomeArena = { slug: "bgmi", label: "BGMI", accent: "#f0a02c" };
const FALLBACK_ARENAS: HomeArena[] = [
  DEFAULT_ARENA,
  { slug: "free-fire-max", label: "Free Fire MAX", accent: "#f8bf59" },
  { slug: "farlight-84", label: "Farlight 84", accent: "#dc8424" },
  { slug: "cod-mobile", label: "CODM", accent: "#e8a54a" },
];
const MY_GAMES_KEY = "ca-my-games-v1";
/** Fired after a local write so every subscriber re-reads the store. */
const MY_GAMES_EVENT = "ca:my-games";
const EMPTY_MY_GAMES: string[] = [];
const EASE: [number, number, number, number] = [0.2, 0.8, 0.2, 1];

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

/** Horizontal bands the game-switch glitch is sliced into. */
const GLITCH_BANDS = 14;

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
 * Home hero. A dark ink stage holds the giant "Charminar Arena" wordmark with
 * the golden Charminar mark in front of it. Scrolling first lifts the wordmark
 * up and fades it to transparent, then raises the mark into the exact centre of
 * the stage, then brings the name back behind the mark — after which the stage
 * releases to the next section. No 3D, no gradients — just the logo's gold.
 */
export function HomeHero({
  branding,
  navItems = [],
  games = [],
  clerkEnabled = false,
  isAdmin = false,
  activeCountsByGame = {},
}: {
  branding: SiteBranding;
  navItems?: HomeNavItem[];
  games?: HomeArena[];
  clerkEnabled?: boolean;
  isAdmin?: boolean;
  activeCountsByGame?: Record<string, number>;
}) {
  const arenas =
    games.length > 0
      ? games.map((g, i) => ({
          slug: g.slug,
          label: g.label,
          accent: g.accent || ACCENT_PALETTE[i % ACCENT_PALETTE.length]!,
        }))
      : FALLBACK_ARENAS;
  const labelBySlug = new Map(arenas.map((a) => [a.slug, a.label]));
  const fallbackArena = arenas[0] ?? DEFAULT_ARENA;

  const reduced = usePrefersReducedMotion();
  const initialSlug =
    arenas.find((a) => (activeCountsByGame[a.slug] ?? 0) > 0)?.slug ??
    fallbackArena.slug;
  const [activeSlug, setActiveSlug] = useState<string>(initialSlug);
  const myGames = useSyncExternalStore(
    subscribeMyGames,
    getMyGamesSnapshot,
    () => EMPTY_MY_GAMES,
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const wrapRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const nameWrapRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLHeadingElement>(null);
  const markWrapRef = useRef<HTMLDivElement>(null);
  const markRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);
  const glitchRef = useRef<HTMLDivElement>(null);
  const glitchTl = useRef<gsap.core.Timeline | null>(null);

  const activeArena = arenas.find((a) => a.slug === activeSlug) ?? fallbackArena;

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

  // The mark (and the giant name, faintly) lean with the pointer.
  useEffect(() => {
    if (reduced) return;
    const mark = markRef.current;
    const name = nameRef.current;
    if (!mark || !name) return;
    const mx = gsap.quickTo(mark, "x", { duration: 0.7, ease: "power3.out" });
    const my = gsap.quickTo(mark, "y", { duration: 0.7, ease: "power3.out" });
    const nx = gsap.quickTo(name, "x", { duration: 0.9, ease: "power3.out" });
    const onMove = (event: PointerEvent) => {
      const rx = (event.clientX / window.innerWidth) * 2 - 1;
      const ry = (event.clientY / window.innerHeight) * 2 - 1;
      mx(rx * 14);
      my(ry * 10);
      nx(rx * -6);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [reduced]);

  // Scroll: the mark lifts away so the wordmark behind it is revealed.
  useGSAP(
    () => {
      const wrap = wrapRef.current;
      const stage = stageRef.current;
      if (!wrap || !stage) return;

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // Entrance — use explicit fromTo so StrictMode/hydration re-runs never freeze opacity at 0.
        if (markWrapRef.current) {
          gsap.fromTo(
            markWrapRef.current,
            { opacity: 0.25, y: 24 },
            { opacity: 1, y: 0, duration: 0.7, ease: "power3.out", overwrite: "auto" },
          );
        }
        if (nameWrapRef.current) {
          gsap.fromTo(
            nameWrapRef.current,
            { opacity: 0.25, y: 20 },
            { opacity: 1, y: 0, duration: 0.7, delay: 0.04, ease: "power3.out", overwrite: "auto" },
          );
        }

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: wrap,
            start: "top top",
            end: "bottom bottom",
            scrub: 1,
            invalidateOnRefresh: true,
          },
        });

        // The status pill and chips step aside as the reveal begins.
        if (statusRef.current) {
          tl.to(statusRef.current, { opacity: 0, duration: 0.12, ease: "none" }, 0);
        }

        // 1. The white wordmark rises out of the frame and fades to transparent…
        if (nameRef.current) {
          tl.to(
            nameRef.current,
            { yPercent: -62, opacity: 0, duration: 0.46, ease: "power2.in" },
            0,
          );
        }
        // 2. …the golden mark lifts into the exact centre of the stage…
        if (markRef.current) {
          tl.fromTo(
            markRef.current,
            { yPercent: 24, scale: 0.66 },
            { yPercent: 0, scale: 1, duration: 0.46, ease: "power2.out" },
            0.32,
          );
        }
        // 3. …and the name settles back in behind the mark as "Charminar Arena".
        // The timeline ends here, so the lockup is complete exactly as the stage
        // releases and the next section scrolls up into view.
        if (nameRef.current) {
          tl.fromTo(
            nameRef.current,
            { opacity: 0 },
            { opacity: 0.96, yPercent: -8, duration: 0.34, ease: "power2.out", immediateRender: false },
            0.64,
          );
        }
      });

      return () => mm.revert();
    },
    { scope: wrapRef, dependencies: [reduced] },
  );

  const runGlitch = useCallback(() => {
    if (reduced) return;
    const box = glitchRef.current;
    if (!box) return;
    const bands = box.querySelectorAll<HTMLElement>(".ca-glitch-band");
    if (!bands.length) return;
    glitchTl.current?.kill();
    const tl = gsap.timeline({
      onComplete: () => {
        gsap.set(bands, { opacity: 0 });
      },
    });
    tl.set(bands, { opacity: 0.8, xPercent: 0 });
    for (let i = 0; i < 8; i += 1) {
      tl.to(bands, {
        xPercent: () => gsap.utils.random(-7, 7),
        opacity: () => gsap.utils.random(0.15, 0.75),
        duration: 0.1,
        ease: "none",
        stagger: { each: 0.006, from: "random" },
      });
    }
    tl.to(bands, { opacity: 0, xPercent: 0, duration: 0.16, ease: "none" });
    glitchTl.current = tl;
  }, [reduced]);

  const persistMyGames = useCallback((next: string[]) => {
    writeMyGames(next);
  }, []);

  const selectGame = useCallback(
    (slug: string) => {
      void playSfx("click");
      setActiveSlug(slug);
      if (!myGames.includes(slug)) writeMyGames([...myGames, slug]);
      runGlitch();
    },
    [myGames, runGlitch],
  );

  const closeAll = useCallback(() => {
    setMenuOpen(false);
    setDrawerOpen(false);
  }, []);

  const logoSrc =
    !branding.logoUrl || branding.logoUrl === "/img/logo.png"
      ? "/img/charminar-gold.png"
      : branding.logoUrl;

  return (
    <section
      ref={wrapRef}
      className="ca-home relative w-full"
      style={
        {
          "--accent": activeArena.accent,
          height: reduced ? "100svh" : "calc(100svh + 150vh)",
        } as CSSProperties
      }
    >
      <div
        ref={stageRef}
        className="ca-stage sticky top-0 w-full overflow-hidden"
        style={{ height: "100svh", minHeight: 620 }}
      >
        {/* Behind everything — the pointer-following ink */}
        <InkBlobs
          reduced={reduced}
          accent={activeArena.accent}
          className="ca-blobs absolute inset-0 z-0 h-full w-full"
        />

        {/* The giant wordmark, sitting behind the mark */}
        <div
          ref={nameWrapRef}
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
        >
          <h1 ref={nameRef} className="ca-name select-none text-center">
            <span className="block">Charminar</span>
            <span className="block">Arena</span>
          </h1>
        </div>

        {/* The golden mark in front — lifts into the centre on scroll */}
        <div
          ref={markWrapRef}
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
        >
          <div ref={markRef} className="ca-mark-frame">
            <img
              src={logoSrc}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="block h-full w-full object-contain"
            />
          </div>
        </div>

        {/* Game-switch glitch */}
        <div
          ref={glitchRef}
          aria-hidden="true"
          className="ca-glitch pointer-events-none absolute inset-0 z-40"
        >
          {Array.from({ length: GLITCH_BANDS }, (_, i) => (
            <span
              key={i}
              className="ca-glitch-band"
              style={{
                top: `${(i * 100) / GLITCH_BANDS}%`,
                height: `${100 / GLITCH_BANDS}%`,
              }}
            />
          ))}
        </div>

        {/* Transparent nav */}
        <nav className="ca-nav" aria-label="Home">
          <Link
            href="/"
            aria-label={`${branding.siteName} home`}
            className="flex shrink-0 items-center"
          >
            <CharminarLogo
              variant="stacked-text"
              size={38}
              src={logoSrc}
              alt={branding.logoAlt}
              label={branding.siteName}
              compactMobile
            />
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              className="ca-menu-oval"
              aria-label="Menu"
              aria-expanded={menuOpen}
              aria-haspopup="dialog"
              onClick={() => {
                void playSfx("click");
                setMenuOpen(true);
              }}
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
              <span className="ca-oval-label">Menu</span>
            </button>

            <button
              type="button"
              className="ca-menu-oval"
              aria-label={`My games, ${myGames.length} saved`}
              aria-expanded={drawerOpen}
              aria-haspopup="dialog"
              onClick={() => {
                void playSfx("click");
                setDrawerOpen(true);
              }}
            >
              <Gamepad2 className="h-4 w-4" aria-hidden="true" />
              <span className="ca-oval-label">My Games</span>
              <span className="ca-count" aria-hidden="true">
                {myGames.length}
              </span>
            </button>
          </div>
        </nav>

        {/* Status + tagline + scroll cue */}
        <div
          ref={statusRef}
          className="ca-hero-copy pointer-events-none absolute inset-x-0 z-50 flex flex-col items-center gap-2 px-4"
        >
          <span className="ca-status">
            <span className="ca-status-dot" aria-hidden="true" />
            Now playing · {activeArena.label}
          </span>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <p className="ca-chipline">
              {branding.heroLine1} {branding.heroLine2}
            </p>
            <span className="ca-chipline">
              <span>Scroll</span>
              <ChevronDown className="ca-scroll-cue h-4 w-4" aria-hidden="true" />
            </span>
          </div>
        </div>

        {/* Bottom bar — the four arenas + Register */}
        <div className="ca-bottombar absolute inset-x-0 bottom-0 z-50 flex items-center gap-2 px-3 md:gap-3 md:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto">
            {arenas.map((a) => {
              const count = activeCountsByGame[a.slug] ?? 0;
              return (
                <button
                  key={a.slug}
                  type="button"
                  aria-pressed={activeSlug === a.slug}
                  onClick={() => selectGame(a.slug)}
                  className="ca-pill shrink-0"
                >
                  <span>{a.label}</span>
                  {count > 0 ? (
                    <span
                      className="inline-flex h-5 min-w-5 items-center justify-center bg-[#f0a02c] px-1 text-[10px] font-black leading-none text-[#0a0a0a]"
                      aria-label={`${count} active`}
                    >
                      {count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
          <Link
            href={`/tournaments?game=${activeSlug}`}
            onClick={() => void playSfx("navigate")}
            className="ca-pill ca-pill--solid shrink-0"
          >
            Register
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only"> for {activeArena.label}</span>
          </Link>
        </div>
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
                ) : null}
                {isAdmin ? (
                  <Link
                    href="/admin"
                    onClick={() => {
                      void playSfx("navigate");
                      closeAll();
                    }}
                    className="ca-pill border-[#f0a02c] text-[#f0a02c] hover:bg-[#f0a02c] hover:text-[#0a0a0a]"
                  >
                    Admin Desk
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
  );
}
