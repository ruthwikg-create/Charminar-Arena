"use client";

import { useCallback, useRef, type ReactNode } from "react";
import { getCardTheme } from "@/lib/card-themes";

/** Peak 3D tilt (degrees) applied while the pointer moves across an animated card. */
const MAX_TILT = 11;

/**
 * Wraps player/team card content with the animated skin stored in
 * `players.card_theme`. The `default` theme resolves to `data-anim="none"`,
 * which keeps the classic, non-animated card.
 *
 * Animated skins also get a premium interaction layer: a cursor-tracking 3D
 * tilt, a glare that follows the pointer, a periodic gloss sweep and a glow
 * frame (the latter two are pure CSS on `.player-card-skin`). Everything is
 * disabled when the user prefers reduced motion.
 */
export function PlayerCardSkin({
  cardTheme,
  className = "",
  children,
}: {
  cardTheme: string | null | undefined;
  className?: string;
  children: ReactNode;
}) {
  const theme = getCardTheme(cardTheme);
  const animated = theme.anim !== "none";
  const rootRef = useRef<HTMLDivElement>(null);
  const rectRef = useRef<DOMRect | null>(null);

  const handleEnter = useCallback(() => {
    const el = rootRef.current;
    if (el) rectRef.current = el.getBoundingClientRect();
  }, []);

  const handleMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!animated) return;
      const el = rootRef.current;
      if (!el) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const rect = rectRef.current ?? el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const px = (event.clientX - rect.left) / rect.width;
      const py = (event.clientY - rect.top) / rect.height;
      const rotateX = ((0.5 - py) * MAX_TILT).toFixed(2);
      const rotateY = ((px - 0.5) * MAX_TILT * 1.35).toFixed(2);

      el.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.05, 1.05, 1.05)`;
      el.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
      el.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
      el.style.setProperty("--glare", "1");
    },
    [animated],
  );

  const handleLeave = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    el.style.transform = "";
    el.style.setProperty("--glare", "0");
  }, []);

  return (
    <div
      ref={rootRef}
      className={`player-card-skin ${className}`.trim()}
      data-anim={theme.anim}
      data-tone={theme.tone}
      onPointerEnter={handleEnter}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
    >
      {animated ? (
        <>
          <span aria-hidden className="player-card-glare" style={{ opacity: "var(--glare, 0)" }} />
          <span aria-hidden className="player-card-frame" />
        </>
      ) : null}
      {children}
    </div>
  );
}
