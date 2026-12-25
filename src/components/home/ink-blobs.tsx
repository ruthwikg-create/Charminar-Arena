"use client";

import { useEffect, useRef } from "react";

/** How many ink drops trail the pointer. */
const DROPS = 11;
/** Idle drift speed for touch devices, in radians per second. */
const DRIFT = 0.13;

type Drop = { x: number; y: number; r: number; lag: number; phase: number };

/** Resolve a CSS colour token to RGB triplets so the gradient can fade it out. */
function readInk(value: string): [number, number, number] {
  const source = value.trim();
  const hex = /^#?([0-9a-f]{6})$/i.exec(source);
  if (hex?.[1]) {
    const int = Number.parseInt(hex[1], 16);
    return [(int >> 16) & 255, (int >> 8) & 255, int & 255];
  }
  const rgb = /(\d+)\D+(\d+)\D+(\d+)/.exec(source);
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
  return [20, 24, 29];
}

/**
 * Black liquid blobs behind the monument, painted on a 2D canvas.
 * Each drop trails the pointer with its own lag and orbits slightly, so the
 * group reads as one liquid mass. Falls back to a slow drift when the device
 * has no pointer, and paints a single still frame under reduced motion.
 */
export function InkBlobs({
  reduced,
  accent,
  className,
}: {
  reduced: boolean;
  accent?: string;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rawColor = accent || getComputedStyle(canvas).getPropertyValue("--ink");
    const [r, g, b] = readInk(rawColor);
    const ink = (alpha: number) => `rgba(${r}, ${g}, ${b}, ${alpha})`;

    let width = 0;
    let height = 0;
    let raf = 0;
    let last = 0;
    let elapsed = 0;
    let visible = true;

    const target = { x: 0, y: 0 };
    const centre = { x: 0, y: 0 };
    const drops: Drop[] = Array.from({ length: DROPS }, (_, i) => ({
      x: 0,
      y: 0,
      r: 1,
      lag: 0.045 + i * 0.0075,
      phase: (i / DROPS) * Math.PI * 2,
    }));
    let touched = false;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      centre.x = width / 2;
      centre.y = height * 0.52;
      target.x = centre.x;
      target.y = centre.y;
      drops.forEach((drop, i) => {
        drop.x = centre.x;
        drop.y = centre.y;
        drop.r = (0.16 - i * 0.006) * Math.min(width, height) * 1.05;
      });
    };

    const paint = (t: number) => {
      ctx.clearRect(0, 0, width, height);

      // Idle hands wander; a moving pointer takes over.
      if (!touched) {
        target.x = centre.x + Math.sin(t * DRIFT) * width * 0.19;
        target.y = centre.y + Math.cos(t * DRIFT * 0.8) * height * 0.13;
      }

      for (const drop of drops) {
        const orbitR = Math.min(width, height) * 0.1;
        const ox = Math.cos(t * 0.7 + drop.phase) * orbitR;
        const oy = Math.sin(t * 0.55 + drop.phase) * orbitR;
        drop.x += (target.x + ox - drop.x) * drop.lag;
        drop.y += (target.y + oy - drop.y) * drop.lag;

        const grad = ctx.createRadialGradient(
          drop.x,
          drop.y,
          drop.r * 0.16,
          drop.x,
          drop.y,
          drop.r,
        );
        grad.addColorStop(0, ink(0.95));
        grad.addColorStop(0.55, ink(0.62));
        grad.addColorStop(1, ink(0));
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(drop.x, drop.y, drop.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      const delta = last ? Math.min((now - last) / 1000, 0.05) : 0.016;
      last = now;
      elapsed += delta;
      paint(elapsed);
      raf = window.requestAnimationFrame(tick);
    };

    const onMove = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      const x = event.clientX - box.left;
      const y = event.clientY - box.top;
      touched = true;
      target.x = x;
      target.y = y;
    };

    resize();

    if (reduced) {
      paint(0);
      return;
    }

    window.addEventListener("pointermove", onMove, { passive: true });
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = Boolean(entry?.isIntersecting);
        if (visible && !raf) {
          last = 0;
          raf = window.requestAnimationFrame(tick);
        } else if (!visible && raf) {
          window.cancelAnimationFrame(raf);
          raf = 0;
        }
      },
      { threshold: 0 },
    );
    observer.observe(canvas);
    window.addEventListener("resize", resize);

    raf = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", resize);
      observer.disconnect();
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [reduced, accent]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={className}
      style={{ filter: "blur(6px)" }}
    />
  );
}
