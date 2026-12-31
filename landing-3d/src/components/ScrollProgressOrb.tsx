import { useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";

/**
 * Floating crimson-eclipse scroll-progress indicator and smooth back-to-top button.
 */
export function ScrollProgressOrb() {
  const [visible, setVisible] = useState(false);
  const circleRef = useRef<SVGCircleElement | null>(null);
  const radius = 20;
  const circumference = 2 * Math.PI * radius;

  useEffect(() => {
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const y = window.scrollY || 0;
      const docH = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      const pct = Math.min(1, Math.max(0, y / docH));
      setVisible(y > 420);
      if (circleRef.current) {
        circleRef.current.style.strokeDashoffset = (
          circumference *
          (1 - pct)
        ).toFixed(2);
      }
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
  }, [circumference]);

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className={`es-scroll-orb ${visible ? "is-visible" : ""}`}
      aria-label="Back to top"
    >
      <svg viewBox="0 0 48 48" className="es-scroll-orb-svg" aria-hidden="true">
        <circle cx="24" cy="24" r={radius} className="es-scroll-orb-track" />
        <circle
          ref={circleRef}
          cx="24"
          cy="24"
          r={radius}
          className="es-scroll-orb-arc"
          style={{
            strokeDasharray: circumference,
            strokeDashoffset: circumference,
          }}
        />
      </svg>
      <ArrowUp size={16} strokeWidth={2.2} aria-hidden="true" />
    </button>
  );
}
