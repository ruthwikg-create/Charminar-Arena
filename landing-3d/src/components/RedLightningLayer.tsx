import { useEffect, useRef } from "react";

interface BoltSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
}

interface ActiveBolt {
  segments: BoltSegment[];
  flashX: number;
  flashY: number;
  born: number;
  duration: number;
  doublePulse: boolean;
}

function buildBolt(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  displacement: number,
  width: number,
  depth: number,
  out: BoltSegment[],
) {
  if (depth <= 0) {
    out.push({ x1, y1, x2, y2, width });
    return;
  }
  const mx = (x1 + x2) * 0.5 + (Math.random() - 0.5) * displacement;
  const my = (y1 + y2) * 0.5 + (Math.random() - 0.5) * (displacement * 0.25);
  buildBolt(x1, y1, mx, my, displacement * 0.54, width, depth - 1, out);
  buildBolt(mx, my, x2, y2, displacement * 0.54, width, depth - 1, out);

  // Occasional jagged side branches for authentic storm lightning
  if (depth >= 2 && depth <= 5 && Math.random() < 0.36) {
    const dir = Math.random() < 0.5 ? -1 : 1;
    const bx = mx + dir * (40 + Math.random() * 110);
    const by = my + 55 + Math.random() * 130;
    buildBolt(mx, my, bx, by, displacement * 0.42, width * 0.58, depth - 2, out);
  }
}

/**
 * Ambient photorealistic branching red lightning strikes firing organically
 * behind the hero logo across the dark storm flanks (disabled in reduced motion).
 */
export function RedLightningLayer({
  reducedMotion,
  active,
}: {
  reducedMotion: boolean;
  active: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (reducedMotion || !active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let logicalW = 1;
    let logicalH = 1;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.max(1, Math.floor(rect.width * dpr));
      const nextH = Math.max(1, Math.floor(rect.height * dpr));
      logicalW = Math.max(1, rect.width);
      logicalH = Math.max(1, rect.height);
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);
    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);

    let rafId = 0;
    let nextStrikeAt = performance.now() + 750; // Welcome strike shortly after reveal
    const bolts: ActiveBolt[] = [];

    const spawnStrike = (now: number) => {
      const w = logicalW;
      const h = logicalH;
      // Bias strikes onto left & right storm flanks so the central logo reads crisply
      const leftSide = Math.random() < 0.5;
      const startX = leftSide
        ? w * (0.1 + Math.random() * 0.25)
        : w * (0.65 + Math.random() * 0.25);
      const endX = startX + (Math.random() - 0.5) * w * 0.14;
      const startY = -10;
      const endY = h * (0.52 + Math.random() * 0.36);

      const segments: BoltSegment[] = [];
      buildBolt(startX, startY, endX, endY, Math.min(w, h) * 0.14, 2.4, 6, segments);

      bolts.push({
        segments,
        flashX: (startX + endX) * 0.5,
        flashY: h * 0.28,
        born: now,
        duration: 460 + Math.random() * 240,
        doublePulse: Math.random() < 0.72,
      });

      // Occasional twin distant strike on opposite flank
      if (Math.random() < 0.38) {
        const ox = leftSide
          ? w * (0.68 + Math.random() * 0.22)
          : w * (0.1 + Math.random() * 0.22);
        const oSegs: BoltSegment[] = [];
        buildBolt(
          ox,
          -10,
          ox + (Math.random() - 0.5) * w * 0.1,
          h * (0.44 + Math.random() * 0.28),
          Math.min(w, h) * 0.11,
          1.7,
          5,
          oSegs,
        );
        bolts.push({
          segments: oSegs,
          flashX: ox,
          flashY: h * 0.24,
          born: now + 95,
          duration: 360 + Math.random() * 180,
          doublePulse: false,
        });
      }

      nextStrikeAt = now + 2600 + Math.random() * 2900;
    };

    const drawFrame = (now: number) => {
      const rectW = canvas.clientWidth;
      const rectH = canvas.clientHeight;
      if (
        rectW > 0 &&
        rectH > 0 &&
        (Math.abs(rectW - logicalW) > 0.5 || Math.abs(rectH - logicalH) > 0.5)
      ) {
        resize();
      }
      const w = logicalW;
      const h = logicalH;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.restore();

      if (now >= nextStrikeAt) {
        spawnStrike(now);
      }

      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i]!;
        const age = now - b.born;
        if (age < 0) continue;
        if (age > b.duration) {
          bolts.splice(i, 1);
          continue;
        }

        const p = age / b.duration;
        // Realistic double-tap flicker envelope
        let intensity = 0;
        if (b.doublePulse) {
          if (p < 0.14) intensity = 1 - p * 2.2;
          else if (p < 0.28) intensity = 0.22;
          else if (p < 0.42) intensity = 0.94;
          else intensity = Math.max(0, 0.94 * (1 - (p - 0.42) / 0.58) ** 1.6);
        } else {
          intensity = Math.max(0, (1 - p) ** 1.7);
        }

        // Cloud sheet-glow flash behind the bolt
        const rad = Math.max(w, h) * 0.42;
        const grad = ctx.createRadialGradient(b.flashX, b.flashY, 0, b.flashX, b.flashY, rad);
        grad.addColorStop(0, `rgba(220, 31, 58, ${(intensity * 0.34).toFixed(3)})`);
        grad.addColorStop(0.45, `rgba(140, 12, 28, ${(intensity * 0.15).toFixed(3)})`);
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.globalCompositeOperation = "lighter";

        // Pass 1: wide crimson outer plasma glow
        ctx.strokeStyle = `rgba(220, 31, 58, ${(intensity * 0.55).toFixed(3)})`;
        ctx.shadowColor = "rgba(220, 31, 58, 0.95)";
        ctx.shadowBlur = 24;
        ctx.beginPath();
        for (const s of b.segments) {
          ctx.lineWidth = s.width * 3.2;
          ctx.moveTo(s.x1, s.y1);
          ctx.lineTo(s.x2, s.y2);
        }
        ctx.stroke();

        // Pass 2: bright red electric arc
        ctx.shadowBlur = 10;
        ctx.strokeStyle = `rgba(255, 78, 102, ${(intensity * 0.88).toFixed(3)})`;
        ctx.beginPath();
        for (const s of b.segments) {
          ctx.lineWidth = s.width * 1.4;
          ctx.moveTo(s.x1, s.y1);
          ctx.lineTo(s.x2, s.y2);
        }
        ctx.stroke();

        // Pass 3: crisp pale rose-white core
        ctx.shadowBlur = 0;
        ctx.strokeStyle = `rgba(255, 224, 229, ${(intensity * 0.96).toFixed(3)})`;
        ctx.beginPath();
        for (const s of b.segments) {
          ctx.lineWidth = Math.max(0.7, s.width * 0.55);
          ctx.moveTo(s.x1, s.y1);
          ctx.lineTo(s.x2, s.y2);
        }
        ctx.stroke();

        ctx.restore();
      }

      rafId = window.requestAnimationFrame(drawFrame);
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", resize);
      window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion, active]);

  if (reducedMotion) return null;
  return (
    <canvas
      ref={canvasRef}
      className="es-lightning-canvas"
      aria-hidden="true"
    />
  );
}
