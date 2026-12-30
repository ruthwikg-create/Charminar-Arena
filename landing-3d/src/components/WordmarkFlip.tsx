import { useEffect, useState } from "react";

interface WordmarkFrame {
  id: string;
  font: string;
  line1: string;
  line2: string;
  scale: number;
  rotate: number;
  tracking: string;
  lineHeight: number;
  weight?: number;
}

/**
 * Huge centered wordmark inspired by https://anoma.ly/, cycling continuously
 * across 8 raw hand-lettered / brush / chalk / marker webfonts.
 */
const FRAMES: WordmarkFrame[] = [
  {
    id: "sedgwick-display",
    font: '"Sedgwick Ave Display", cursive',
    line1: "CHARMINAR",
    line2: "ARENA",
    scale: 0.88,
    rotate: -1.4,
    tracking: "0.02em",
    lineHeight: 0.92,
  },
  {
    id: "permanent-marker",
    font: '"Permanent Marker", cursive',
    line1: "CHARMINAR",
    line2: "ARENA",
    scale: 0.72,
    rotate: -2.0,
    tracking: "0.02em",
    lineHeight: 0.98,
  },
  {
    id: "east-sea-dokdo",
    font: '"East Sea Dokdo", cursive',
    line1: "CHARMINAR",
    line2: "ARENA",
    scale: 1.15,
    rotate: -1.0,
    tracking: "0.03em",
    lineHeight: 0.76,
  },
  {
    id: "caveat-brush",
    font: '"Caveat Brush", cursive',
    line1: "Charminar",
    line2: "Arena",
    scale: 0.96,
    rotate: 1.2,
    tracking: "0.01em",
    lineHeight: 0.86,
  },
  {
    id: "sedgwick-ave",
    font: '"Sedgwick Ave", cursive',
    line1: "CHARMINAR",
    line2: "ARENA",
    scale: 0.8,
    rotate: -1.6,
    tracking: "0.02em",
    lineHeight: 0.95,
  },
  {
    id: "finger-paint",
    font: '"Finger Paint", cursive',
    line1: "CHARMINAR",
    line2: "ARENA",
    scale: 0.63,
    rotate: 0.8,
    tracking: "0.01em",
    lineHeight: 1.02,
  },
  {
    id: "kalam-bold",
    font: '"Kalam", cursive',
    line1: "CHARMINAR",
    line2: "ARENA",
    scale: 0.79,
    rotate: -1.2,
    tracking: "0.02em",
    lineHeight: 0.94,
    weight: 700,
  },
  {
    id: "rock-salt",
    font: '"Rock Salt", cursive',
    line1: "CHARMINAR",
    line2: "ARENA",
    scale: 0.48,
    rotate: -2.0,
    tracking: "0.02em",
    lineHeight: 1.24,
  },
];

export function WordmarkFlip({ reducedMotion }: { reducedMotion: boolean }) {
  const [frameIdx, setFrameIdx] = useState(0);

  useEffect(() => {
    if (reducedMotion) return;
    const id = window.setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % FRAMES.length);
    }, 340);
    return () => window.clearInterval(id);
  }, [reducedMotion]);

  const active = reducedMotion ? FRAMES[0] : FRAMES[frameIdx];

  return (
    <div className="es-flip-wrap es-flip-wrap--hero">
      <svg className="es-flip-defs" aria-hidden="true" focusable="false">
        <defs>
          <filter id="es-brush-grit" x="-4%" y="-6%" width="108%" height="112%">
            <feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="2" seed="11" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>

      <h1 className="es-flip-h1">
        <span className="es-sr-only">Charminar Arena</span>
        <span
          aria-hidden="true"
          className="es-flip-word es-flip-word--center is-brush"
          style={{
            fontFamily: active.font,
            fontWeight: active.weight ?? 400,
            fontSize: `calc(var(--flip-base) * ${active.scale})`,
            transform: `rotate(${active.rotate}deg)`,
            letterSpacing: active.tracking,
            lineHeight: active.lineHeight,
          }}
        >
          <span className="es-flip-l1">{active.line1}</span>
          <span className="es-flip-l2">{active.line2}</span>
        </span>
      </h1>
    </div>
  );
}
