"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

interface TimeLeft {
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
  started: boolean;
}

function calcTimeLeft(targetIso: string): TimeLeft {
  const diff = new Date(targetIso).getTime() - Date.now();
  if (diff <= 0 || Number.isNaN(diff)) {
    return { days: "00", hours: "00", minutes: "00", seconds: "00", started: true };
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    days: pad(days),
    hours: pad(hours),
    minutes: pad(minutes),
    seconds: pad(seconds),
    started: false,
  };
}

export function HeroCountdown({
  targetIso,
  label,
}: {
  targetIso: string;
  label: string;
}) {
  const [left, setLeft] = useState<TimeLeft | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tick = () => setLeft(calcTimeLeft(targetIso));
    const initId = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(initId);
      clearInterval(id);
    };
  }, [targetIso]);

  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.from(".countdown-tile", {
        y: 12,
        opacity: 0,
        duration: 0.45,
        stagger: 0.06,
        ease: "power2.out",
      });
    },
    { scope: containerRef },
  );

  const units = [
    { v: left?.days ?? "--", k: "DAYS" },
    { v: left?.hours ?? "--", k: "HRS" },
    { v: left?.minutes ?? "--", k: "MIN" },
    { v: left?.seconds ?? "--", k: "SEC" },
  ];

  return (
    <div ref={containerRef} className="space-y-2.5">
      <div className="flex items-center gap-2 text-[11px] font-display font-bold uppercase tracking-[0.18em] text-fg">
        <span className="h-2 w-2 rounded-full bg-danger animate-pulse" />
        <span>{left?.started ? "Live / In Progress" : "Next Tournament Drop"}</span>
        <span className="text-fg-muted">· {label}</span>
      </div>
      <div className="grid grid-cols-4 gap-2 max-w-sm">
        {units.map((u) => (
          <div
            key={u.k}
            className="countdown-tile rounded-md border border-line-stage border-b-2 border-b-brand bg-surface-stage px-2.5 py-2.5 text-center"
          >
            <div className="font-display font-bold text-xl sm:text-2xl text-brand tabular-nums">
              {u.v}
            </div>
            <div className="text-[10px] font-semibold tracking-[0.16em] text-fg-on-stage-muted mt-0.5">
              {u.k}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function HeroTitleReveal({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.from(".hero-word", {
        y: 20,
        opacity: 0,
        duration: 0.6,
        stagger: 0.08,
        ease: "power3.out",
      });
    },
    { scope: ref },
  );

  const words = title.split(" ");
  return (
    <div ref={ref} className="space-y-3">
      <div className="hero-word inline-flex items-center gap-3 text-[11px] font-display font-bold uppercase tracking-[0.22em] text-brand-strong">
        <span className="inline-block h-[2px] w-7 bg-brand" />
        <span>{subtitle}</span>
      </div>
      <h1 className="font-display font-extrabold text-4xl sm:text-6xl lg:text-7xl leading-[1.02] text-fg tracking-tight">
        {words.map((w, i) => (
          <span key={i} className="hero-word inline-block mr-3">
            {w}
          </span>
        ))}
      </h1>
    </div>
  );
}
