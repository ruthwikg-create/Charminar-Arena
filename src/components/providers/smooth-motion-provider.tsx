"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUp } from "lucide-react";
import { playSfx, unlockAudio } from "@/lib/sound";

gsap.registerPlugin(ScrollTrigger);

/** Thin gradient reading-progress bar pinned to the top of the viewport. */
function ScrollProgressBar() {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const el = barRef.current;
      if (!el) return;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      el.style.transform = `scaleX(${progress})`;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[80] h-[3px]"
    >
      <div ref={barRef} className="ca-scroll-progress h-full w-full" />
    </div>
  );
}

/** Floating crimson-eclipse scroll progress indicator & smooth back-to-top button. */
function ScrollToTopOrb() {
  const [visible, setVisible] = useState(false);
  const circleRef = useRef<SVGCircleElement>(null);
  const radius = 20;
  const circumference = 2 * Math.PI * radius;

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY || 0;
      const doc = document.documentElement;
      const max = Math.max(1, doc.scrollHeight - window.innerHeight);
      const progress = Math.min(1, Math.max(0, y / max));
      setVisible(y > 420);
      if (circleRef.current) {
        circleRef.current.style.strokeDashoffset = (
          circumference *
          (1 - progress)
        ).toFixed(2);
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [circumference]);

  return (
    <button
      type="button"
      onClick={() => {
        void playSfx("click");
        window.scrollTo({ top: 0, behavior: "smooth" });
      }}
      aria-label="Back to top"
      className={`fixed right-5 bottom-5 z-[75] grid h-12 w-12 place-items-center rounded-full border border-white/10 bg-[#08060a]/85 text-[#f2eef0] backdrop-blur-md shadow-[0_10px_28px_-8px_rgba(0,0,0,0.9)] transition-all duration-300 cursor-pointer hover:text-[#ff5e74] ${
        visible
          ? "translate-y-0 scale-100 opacity-100 pointer-events-auto"
          : "translate-y-3 scale-90 opacity-0 pointer-events-none"
      }`}
    >
      <svg
        viewBox="0 0 48 48"
        className="absolute inset-0 h-full w-full -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="24"
          cy="24"
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="2"
        />
        <circle
          ref={circleRef}
          cx="24"
          cy="24"
          r={radius}
          fill="none"
          stroke="#dc1f3a"
          strokeWidth="2.2"
          strokeLinecap="round"
          style={{
            strokeDasharray: circumference,
            strokeDashoffset: circumference,
          }}
        />
      </svg>
      <ArrowUp className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

export function SmoothMotionProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isFirstLoad = useRef(true);
  const [curtainKey, setCurtainKey] = useState(0);
  const [curtainVisible, setCurtainVisible] = useState(false);

  // Initialize Lenis smooth scroll synced cleanly with GSAP ScrollTrigger
  // Disabled on /admin and under prefers-reduced-motion
  useEffect(() => {
    if (pathname.startsWith("/admin")) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis({
      duration: 1.0,
      smoothWheel: true,
      wheelMultiplier: 0.92,
      touchMultiplier: 1.0,
    });

    lenis.on("scroll", ScrollTrigger.update);

    const tick = (time: number) => {
      if (document.hidden) return;
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const onVisibility = () => {
      if (document.hidden) lenis.stop();
      else lenis.start();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [pathname]);

  // First user tap unlocks Web Audio / Tone.js / Howler safely
  useEffect(() => {
    const onFirstGesture = () => {
      void unlockAudio();
      window.removeEventListener("pointerdown", onFirstGesture);
      window.removeEventListener("keydown", onFirstGesture);
    };
    window.addEventListener("pointerdown", onFirstGesture, { once: true });
    window.addEventListener("keydown", onFirstGesture, { once: true });
    return () => {
      window.removeEventListener("pointerdown", onFirstGesture);
      window.removeEventListener("keydown", onFirstGesture);
    };
  }, []);

  // Page change SFX + trigger the wipe/curtain transition (skip the first paint)
  useEffect(() => {
    void playSfx("navigate");
    if (isFirstLoad.current) {
      isFirstLoad.current = false;
      return;
    }
    setCurtainKey((k) => k + 1);
    setCurtainVisible(true);
  }, [pathname]);

  // Keep Admin completely plain: zero page wipes
  if (pathname.startsWith("/admin")) {
    return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
  }

  return (
    <MotionConfig reducedMotion="user">
      {/* Route-change smoked crimson eclipse curtain */}
      {curtainVisible ? (
        <div
          key={curtainKey}
          aria-hidden="true"
          className="ca-curtain pointer-events-none fixed inset-0 z-[90]"
          style={{
            background:
              "linear-gradient(160deg, #050507 0%, #190509 48%, #32070e 100%)",
          }}
          onAnimationEnd={() => setCurtainVisible(false)}
        >
          <div
            className="absolute inset-x-0 bottom-0 h-[2px]"
            style={{
              background:
                "linear-gradient(90deg, #8b0f1e, #dc1f3a, #ff5e74)",
              boxShadow: "0 0 18px rgba(220, 31, 58, 0.75)",
            }}
          />
        </div>
      ) : null}

      <ScrollProgressBar />
      <ScrollToTopOrb />

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={pathname}
          initial={{ opacity: 0.01, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0.01, y: -8 }}
          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </MotionConfig>
  );
}
