"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { playSfx, unlockAudio } from "@/lib/sound";

gsap.registerPlugin(ScrollTrigger);

export function SmoothMotionProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();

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

  // Page change SFX
  useEffect(() => {
    void playSfx("navigate");
  }, [pathname]);

  // Keep Admin completely plain: zero page wipes
  if (pathname.startsWith("/admin")) {
    return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
  }

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={pathname}
          initial={{ opacity: 0.01, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0.01, y: -6 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </MotionConfig>
  );
}
