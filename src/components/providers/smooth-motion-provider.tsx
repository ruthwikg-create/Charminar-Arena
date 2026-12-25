"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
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
      {/* Route-change curtain that lifts away, revealing the incoming page */}
      {curtainVisible ? (
        <div
          key={curtainKey}
          aria-hidden="true"
          className="ca-curtain pointer-events-none fixed inset-0 z-[90]"
          style={{
            background:
              "linear-gradient(160deg, #07070a 0%, #160a0c 45%, #2a0d10 100%)",
          }}
          onAnimationEnd={() => setCurtainVisible(false)}
        >
          <div
            className="absolute inset-x-0 bottom-0 h-[3px]"
            style={{
              background:
                "linear-gradient(90deg, var(--figma-red), var(--figma-gold), var(--figma-cyan))",
            }}
          />
        </div>
      ) : null}

      <ScrollProgressBar />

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
