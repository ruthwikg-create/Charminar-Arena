import { useEffect, useState } from "react";

const PRELOAD_IMAGES = [
  "/images/blood-moon-real.webp",
  "/images/storm-clouds-real.webp",
  "/images/crow-up.webp",
  "/images/crow-mid.webp",
  "/images/crow-down.webp",
  "/images/hero-itachi-clean.webp",
  "/images/charminar-eclipse-crest.webp",
] as const;

/**
 * Sleek Blood-Eclipse preloader tracking real asset decode progress before
 * handing off seamlessly to the 5-beat eclipse intro.
 */
export function BloodPreloader({
  reducedMotion,
  onReady,
}: {
  reducedMotion: boolean;
  onReady: () => void;
}) {
  const [progress, setProgress] = useState(0);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (reducedMotion) {
      onReady();
      return;
    }

    let finished = false;
    let doneCount = 0;
    let leaveTimer = 0;

    const finish = () => {
      if (finished) return;
      finished = true;
      setProgress(100);
      setLeaving(true);
      leaveTimer = window.setTimeout(() => onReady(), 360);
    };

    // Never hold visitors longer than 1.25s on slow connections
    const maxTimer = window.setTimeout(finish, 1250);

    PRELOAD_IMAGES.forEach((src) => {
      const img = new Image();
      const mark = () => {
        doneCount += 1;
        setProgress(Math.round((doneCount / PRELOAD_IMAGES.length) * 100));
        if (doneCount >= PRELOAD_IMAGES.length) {
          window.clearTimeout(maxTimer);
          window.setTimeout(finish, 180);
        }
      };
      img.onload = mark;
      img.onerror = mark;
      img.src = src;
    });

    return () => {
      window.clearTimeout(maxTimer);
      window.clearTimeout(leaveTimer);
    };
  }, [reducedMotion, onReady]);

  if (reducedMotion) return null;

  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress / 100);

  return (
    <div
      className={`es-preloader ${leaving ? "is-leaving" : ""}`}
      role="status"
      aria-live="polite"
      aria-label={`Loading Charminar Arena ${progress}%`}
    >
      <div className="es-preloader-ring-wrap" aria-hidden="true">
        <svg viewBox="0 0 110 110" className="es-preloader-svg">
          <circle
            cx="55"
            cy="55"
            r={radius}
            className="es-preloader-track"
          />
          <circle
            cx="55"
            cy="55"
            r={radius}
            className="es-preloader-arc"
            style={{
              strokeDasharray: circumference,
              strokeDashoffset: dashOffset,
            }}
          />
          <circle cx="55" cy="55" r="32" className="es-preloader-core" />
        </svg>
        <span className="es-preloader-pct">{String(progress).padStart(3, "0")}</span>
      </div>

      <div className="es-preloader-meta">
        <span className="es-preloader-title">Charminar Arena</span>
        <div className="es-preloader-bar" aria-hidden="true">
          <span style={{ transform: `scaleX(${progress / 100})` }} />
        </div>
        <span className="es-preloader-sub">Initializing Eclipse Stage</span>
      </div>
    </div>
  );
}
