import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ChevronDown } from "lucide-react";
import { WordmarkFlip } from "./WordmarkFlip";

/**
 * Minimal full-viewport dark hero showcasing only the huge continuously
 * font-flipping CHARMINAR ARENA name over a deeply darkened backdrop.
 */
export function Hero({
  reducedMotion,
  ready,
}: {
  reducedMotion: boolean;
  ready: boolean;
}) {
  const heroRef = useRef<HTMLElement | null>(null);

  // Subtle reveal scale once the moon & crows intro clears
  useEffect(() => {
    if (!ready || reducedMotion || !heroRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".es-flip-wrap--hero",
        { scale: 0.9, opacity: 0 },
        { scale: 1, opacity: 1, duration: 0.85, ease: "power3.out", clearProps: "transform,opacity" },
      );
    }, heroRef);
    return () => ctx.revert();
  }, [ready, reducedMotion]);

  return (
    <section
      id="top"
      ref={heroRef}
      className={`es-hero es-hero--minimal ${reducedMotion ? "is-reduced" : ""}`}
      aria-label="Charminar Arena"
    >
      <div className="es-hero-media" aria-hidden="true">
        <div className="es-hero-parallax">
          <img
            src="/images/hero-stage-crimson.webp"
            alt=""
            width={1344}
            height={756}
            className="es-hero-img es-hero-img--dark"
            decoding="async"
          />
        </div>
        <div className="es-hero-scrim es-hero-scrim--dark" />
      </div>

      <div className="es-hero-center">
        <WordmarkFlip reducedMotion={reducedMotion} />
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
