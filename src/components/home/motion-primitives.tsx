"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ArrowUpRight, CheckCircle2, KeyRound, ShieldCheck, Trophy } from "lucide-react";
import { playSfx } from "@/lib/sound";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/** Word-split scroll-triggered display heading (ported technique, original styles). */
export function AnimatedTitle({
  text,
  className = "",
  as = "h2",
}: {
  text: string;
  className?: string;
  as?: "h1" | "h2" | "h3";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const words = text.split(/\s+/).filter(Boolean);
  const Heading = as;

  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const targets = ref.current?.querySelectorAll(".ca-word");
      if (!targets?.length) return;
      gsap.fromTo(
        targets,
        { opacity: 0, y: 22, rotateX: -28 },
        {
          opacity: 1,
          y: 0,
          rotateX: 0,
          duration: 0.52,
          stagger: 0.045,
          ease: "power3.out",
          scrollTrigger: {
            trigger: ref.current,
            start: "top 88%",
            once: true,
          },
        },
      );
    },
    { scope: ref, dependencies: [text] },
  );

  return (
    <div ref={ref} style={{ perspective: "700px" }}>
      <Heading className={className}>
        {words.map((word, idx) => (
          <span
            key={`${word}-${idx}`}
            className="ca-word inline-block will-change-transform mr-[0.26em] last:mr-0"
          >
            {word}
          </span>
        ))}
      </Heading>
    </div>
  );
}

/** Pointer-driven perspective tilt & amber hover glow card (mouse devices only). */
export function TiltGlowCard({
  children,
  className = "",
  maxTilt = 5,
}: {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [glow, setGlow] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });
  const [canHover, setCanHover] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setCanHover(mq.matches && !reduce.matches);
    sync();
    mq.addEventListener("change", sync);
    reduce.addEventListener("change", sync);
    return () => {
      mq.removeEventListener("change", sync);
      reduce.removeEventListener("change", sync);
    };
  }, []);

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canHover || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    const rotY = (rx - 0.5) * maxTilt * 2;
    const rotX = (ry - 0.5) * -maxTilt * 2;
    cardRef.current.style.transform = `perspective(800px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) scale3d(0.99,0.99,1)`;
    setGlow({ x: rx * 100, y: ry * 100, active: true });
  };

  const handleLeave = () => {
    if (cardRef.current) {
      cardRef.current.style.transform = "";
    }
    setGlow((g) => ({ ...g, active: false }));
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={`relative transition-transform duration-200 ease-out will-change-transform ${className}`}
    >
      {canHover ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] transition-opacity duration-200"
          style={{
            opacity: glow.active ? 1 : 0,
            background: `radial-gradient(280px circle at ${glow.x}% ${glow.y}%, rgba(240,160,44,0.18), transparent 60%)`,
          }}
        />
      ) : null}
      {children}
    </div>
  );
}

/** Crisp esports CTA button with dual-label slide hover & press-in effect. */
export function DiagonalCtaButton({
  href,
  label,
  variant = "crimson",
  className = "",
}: {
  href: string;
  label: string;
  variant?: "amber" | "crimson" | "dark";
  className?: string;
}) {
  const palette =
    variant === "crimson"
      ? "bg-crimson text-crimson-ink hover:bg-crimson-hover"
      : variant === "amber"
        ? "bg-brand text-brand-ink hover:bg-brand-hover"
        : "bg-surface-stage text-[#f5f6f8] border border-line-stage hover:border-crimson hover:text-white";

  return (
    <Link
      href={href}
      onMouseEnter={() => void playSfx("hover")}
      onClick={() => void playSfx("click")}
      className={`group relative inline-flex h-11 items-center justify-center focus-visible:outline-2 focus-visible:outline-crimson focus-visible:outline-offset-2 active:scale-[0.98] motion-reduce:active:scale-100 transition-transform ${className}`}
    >
      <span
        className={`inline-flex h-full items-center gap-2 rounded-[3px] px-6 font-condensed text-xs font-extrabold uppercase tracking-[0.12em] transition-colors duration-150 ${palette}`}
      >
        <span className="relative block h-4 overflow-hidden leading-4">
          <span className="block transition-transform duration-200 ease-out group-hover:-translate-y-full motion-reduce:group-hover:translate-y-0">
            {label}
          </span>
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-full block transition-transform duration-200 ease-out group-hover:-translate-y-full motion-reduce:hidden"
          >
            {label}
          </span>
        </span>
        <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </span>
    </Link>
  );
}

/** Staggered fade + lift reveal for grids and bento tiles. */
export function RevealStagger({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const items = ref.current?.querySelectorAll(":scope > *");
      if (!items?.length) return;
      gsap.fromTo(
        items,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.48,
          stagger: 0.06,
          ease: "power2.out",
          scrollTrigger: {
            trigger: ref.current,
            start: "top 86%",
            once: true,
          },
        },
      );
    },
    { scope: ref },
  );

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

/**
 * Generic on-scroll reveal wrapper — fades & lifts its block into view once.
 * Pass `staggerChildren` to cascade the reveal across direct children instead.
 */
export function ScrollReveal({
  children,
  className = "",
  y = 28,
  delay = 0,
  staggerChildren = false,
}: {
  children: ReactNode;
  className?: string;
  y?: number;
  delay?: number;
  staggerChildren?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const el = ref.current;
      if (!el) return;
      const targets = staggerChildren
        ? el.querySelectorAll(":scope > *")
        : el;
      gsap.fromTo(
        targets,
        { opacity: 0, y },
        {
          opacity: 1,
          y: 0,
          duration: 0.6,
          delay,
          stagger: staggerChildren ? 0.07 : 0,
          ease: "power3.out",
          scrollTrigger: {
            trigger: el,
            start: "top 92%",
            once: true,
          },
        },
      );
    },
    { scope: ref },
  );

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

/** Scroll-triggered animated numeric counter (e.g. players, teams, tournaments, prize pool). */
export function AnimatedCounter({
  value,
  prefix = "",
  suffix = "",
  label,
  sublabel,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  label: string;
  sublabel?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [display, setDisplay] = useState(value);

  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
      }
      const obj = { n: 0 };
      gsap.to(obj, {
        n: value,
        duration: 1.05,
        ease: "power2.out",
        scrollTrigger: {
          trigger: ref.current,
          start: "top 88%",
          once: true,
        },
        onUpdate: () => setDisplay(Math.round(obj.n)),
      });
    },
    { scope: ref, dependencies: [value] },
  );

  return (
    <div
      ref={ref}
      className="rounded-[10px] border border-line-stage border-t-2 border-t-brand bg-surface-stage p-6 text-white"
    >
      <div className="font-display font-extrabold text-3xl sm:text-4xl lg:text-5xl text-brand tabular-nums leading-none">
        {prefix}
        {display.toLocaleString("en-IN")}
        {suffix}
      </div>
      <div className="mt-2 font-display text-xs font-bold uppercase tracking-[0.18em] text-white">
        {label}
      </div>
      {sublabel ? <div className="mt-1 text-xs text-fg-on-stage-muted">{sublabel}</div> : null}
    </div>
  );
}

const STEP_META = [
  {
    icon: ShieldCheck,
    eyebrow: "Step 01 · Identity",
    title: "Create Your Account",
    fallback: "Sign in with verified credentials and complete your player profile and in-game ID.",
    art: "/img/banner.jpg",
  },
  {
    icon: Trophy,
    eyebrow: "Step 02 · Arena",
    title: "Pick a Tournament",
    fallback: "Choose an active bracket across BGMI, COD:M, Free Fire MAX, or Farlight 84.",
    art: "/img/banner.jpg",
  },
  {
    icon: CheckCircle2,
    eyebrow: "Step 03 · Lineup",
    title: "Register Your Squad",
    fallback: "Lock your solo, duo, or squad lineup and confirm the fair-play ruleset.",
    art: "/img/banner.jpg",
  },
  {
    icon: KeyRound,
    eyebrow: "Step 04 · Match Day",
    title: "Get Private Room Details",
    fallback: "Once approved, receive your encrypted Room ID & password inside My Matches and email.",
    art: "/img/banner.jpg",
  },
];

/** Pinned 4-step scroll story on desktop; clean stacked grid on phone/tablet & reduced motion. */
export function PinnedJoinStory({ steps }: { steps: string[] }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [activeStep, setActiveStep] = useState(0);

  const items = STEP_META.map((meta, idx) => ({
    ...meta,
    body: steps[idx] || meta.fallback,
  }));

  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const mm = gsap.matchMedia();
      mm.add("(min-width: 1024px)", () => {
        ScrollTrigger.create({
          trigger: wrapRef.current,
          start: "top top+=96",
          end: "+=1100",
          pin: true,
          scrub: 0.4,
          onUpdate: (self) => {
            const idx = Math.min(3, Math.floor(self.progress * 4));
            setActiveStep(idx);
          },
        });
      });
      return () => mm.revert();
    },
    { scope: wrapRef },
  );

  const active = items[activeStep] ?? items[0]!;
  const ActiveIcon = active.icon;

  return (
    <div ref={wrapRef} className="w-full">
      {/* Desktop pinned interactive story view */}
      <div className="hidden lg:grid grid-cols-12 gap-8 items-center rounded-[12px] border border-line-stage bg-surface-ad p-10 text-white shadow-xl">
        <div className="col-span-5 space-y-3">
          {items.map((item, idx) => {
            const isCurrent = idx === activeStep;
            const Icon = item.icon;
            return (
              <button
                key={item.eyebrow}
                type="button"
                aria-pressed={isCurrent}
                onClick={() => setActiveStep(idx)}
                className={`w-full text-left rounded-[10px] border p-4 transition-all duration-200 cursor-pointer flex items-start gap-3.5 ${
                  isCurrent
                    ? "border-brand bg-[#1d2228] shadow-[0_8px_24px_rgba(240,160,44,0.14)]"
                    : "border-line-stage bg-surface-stage/60 opacity-75 hover:opacity-100 hover:border-brand/50"
                }`}
              >
                <span
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] font-display font-bold text-sm ${
                    isCurrent ? "bg-brand text-brand-ink" : "bg-[#262b32] text-brand"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[10px] font-display font-bold uppercase tracking-[0.2em] text-brand">
                    {item.eyebrow}
                  </div>
                  <div className="font-display font-bold text-lg text-white leading-tight mt-0.5">
                    {item.title}
                  </div>
                  <p className="text-xs text-fg-on-stage-muted mt-1 leading-relaxed">{item.body}</p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="col-span-7 relative overflow-hidden rounded-[12px] border border-brand/40 aspect-[16/9] bg-surface-stage">
          {items.map((item, idx) => (
            <img
              key={item.art}
              src={item.art}
              alt={item.title}
              loading="lazy"
              className={`absolute inset-0 h-full w-full object-cover object-[50%_20%] transition-all duration-500 ${
                idx === activeStep ? "opacity-100 scale-100" : "opacity-0 scale-105 pointer-events-none"
              }`}
            />
          ))}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#121519]/92 via-[#121519]/25 to-transparent" />
          <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 rounded-[6px] bg-brand px-2.5 py-1 text-[10px] font-display font-extrabold uppercase tracking-[0.16em] text-brand-ink">
                <ActiveIcon className="h-3.5 w-3.5" />
                <span>{active.eyebrow}</span>
              </div>
              <div className="font-display font-extrabold text-3xl uppercase text-white">
                {active.title}
              </div>
            </div>
            <div className="flex items-center gap-1.5 pb-1">
              {items.map((_, idx) => (
                <span
                  key={idx}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    idx === activeStep ? "w-8 bg-brand" : "w-2 bg-white/35"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile / tablet crisp responsive 4-step grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 lg:hidden">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.eyebrow}
              className="rounded-[10px] border border-line-stage border-t-2 border-t-brand bg-surface-stage p-5 text-white space-y-2.5"
            >
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] bg-brand text-brand-ink">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="text-[10px] font-display font-bold uppercase tracking-[0.18em] text-brand">
                  {item.eyebrow}
                </span>
              </div>
              <div className="font-display font-bold text-lg text-white">{item.title}</div>
              <p className="text-xs text-fg-on-stage-muted leading-relaxed">{item.body}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
