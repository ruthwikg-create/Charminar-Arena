"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Eraser, Undo2 } from "lucide-react";
import { CHARMINAR_GOLD_HEX } from "@/lib/player-meta";

const INK_SWATCHES = [
  { label: "Charminar Gold", value: CHARMINAR_GOLD_HEX },
  { label: "Bright Gold", value: "#f8bf59" },
  { label: "Amber", value: "#dc8424" },
  { label: "White", value: "#ffffff" },
  { label: "Crimson", value: "#d4121a" },
  { label: "Teal", value: "#12a594" },
  { label: "Obsidian", value: "#0a0a0a" },
] as const;

const WIDTH_OPTIONS = [
  { label: "Thin", size: 2.2 },
  { label: "Med", size: 3.6 },
  { label: "Bold", size: 5.5 },
] as const;

interface Point {
  x: number;
  y: number;
}

interface Stroke {
  color: string;
  size: number;
  points: Point[];
}

function renderStrokes(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  strokes: Stroke[],
) {
  ctx.clearRect(0, 0, width, height);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (const stroke of strokes) {
    if (stroke.points.length === 0) continue;
    ctx.strokeStyle = stroke.color;
    ctx.fillStyle = stroke.color;
    ctx.lineWidth = stroke.size;

    if (stroke.points.length === 1) {
      const p = stroke.points[0]!;
      ctx.beginPath();
      ctx.arc(p.x, p.y, stroke.size / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }

    ctx.beginPath();
    ctx.moveTo(stroke.points[0]!.x, stroke.points[0]!.y);
    for (let i = 1; i < stroke.points.length - 1; i += 1) {
      const cur = stroke.points[i]!;
      const next = stroke.points[i + 1]!;
      const midX = (cur.x + next.x) / 2;
      const midY = (cur.y + next.y) / 2;
      ctx.quadraticCurveTo(cur.x, cur.y, midX, midY);
    }
    const last = stroke.points[stroke.points.length - 1]!;
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
  }
}

/**
 * Interactive mouse/touch/stylus signature canvas.
 * Defaults to Charminar Arena's logo gold (`#f0a02c`) and exports a transparent PNG.
 */
export function SignaturePad({
  saving = false,
  onSaveBlob,
}: {
  saving?: boolean;
  onSaveBlob: (blob: Blob) => Promise<void>;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const strokesRef = useRef<Stroke[]>([]);

  const [color, setColor] = useState<string>(CHARMINAR_GOLD_HEX);
  const [lineWidth, setLineWidth] = useState<number>(3.6);
  const [strokeCount, setStrokeCount] = useState(0);

  const CANVAS_W = 560;
  const CANVAS_H = 180;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = CANVAS_W * dpr;
    canvas.height = CANVAS_H * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    renderStrokes(ctx, CANVAS_W, CANVAS_H, strokesRef.current);
  }, []);

  const redraw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    renderStrokes(ctx, CANVAS_W, CANVAS_H, strokesRef.current);
  };

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getPoint(e);
    strokesRef.current = [...strokesRef.current, { color, size: lineWidth, points: [pt] }];
    setStrokeCount(strokesRef.current.length);
    redraw();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const list = strokesRef.current;
    const active = list[list.length - 1];
    if (!active) return;
    active.points.push(getPoint(e));
    redraw();
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const handleUndo = () => {
    if (strokesRef.current.length === 0) return;
    strokesRef.current = strokesRef.current.slice(0, -1);
    setStrokeCount(strokesRef.current.length);
    redraw();
  };

  const handleClear = () => {
    strokesRef.current = [];
    setStrokeCount(0);
    redraw();
  };

  const handleExport = () => {
    const canvas = canvasRef.current;
    if (!canvas || strokesRef.current.length === 0) return;
    canvas.toBlob((blob) => {
      if (blob) void onSaveBlob(blob);
    }, "image/png");
  };

  return (
    <div className="space-y-2.5">
      <div className="relative overflow-hidden border brass-hairline bg-[#0a0a0c]">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          aria-label="Draw your signature"
          className="block h-[144px] w-full cursor-crosshair touch-none"
        />
        {strokeCount === 0 ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] font-bold uppercase tracking-[0.18em] text-[#f0a02c]/45">
            Draw your signature here
          </div>
        ) : null}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 bottom-6 border-b border-dashed border-white/15"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {INK_SWATCHES.map((swatch) => (
            <button
              key={swatch.value}
              type="button"
              title={swatch.label}
              aria-label={`Signature color ${swatch.label}`}
              onClick={() => setColor(swatch.value)}
              className={`h-6 w-6 cursor-pointer rounded-full border-2 transition-transform ${
                color === swatch.value ? "scale-110 border-ivory" : "border-white/25 hover:scale-105"
              }`}
              style={{ backgroundColor: swatch.value }}
            />
          ))}
        </div>

        <div className="flex items-center gap-1">
          {WIDTH_OPTIONS.map((w) => (
            <button
              key={w.label}
              type="button"
              onClick={() => setLineWidth(w.size)}
              className={`cursor-pointer border px-2 py-1 text-[10px] font-bold uppercase tracking-wider ${
                lineWidth === w.size
                  ? "border-[#f0a02c] bg-[#f0a02c] text-[#0a0a0a]"
                  : "border-line bg-night text-ivory-muted hover:border-brass"
              }`}
            >
              {w.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={strokeCount === 0 || saving}
            className="inline-flex h-8 cursor-pointer items-center gap-1 border border-line bg-night px-2.5 text-[10px] font-bold uppercase tracking-wider text-ivory hover:border-brass disabled:opacity-40"
          >
            <Undo2 className="h-3 w-3" /> Undo
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={strokeCount === 0 || saving}
            className="inline-flex h-8 cursor-pointer items-center gap-1 border border-line bg-night px-2.5 text-[10px] font-bold uppercase tracking-wider text-ivory hover:border-danger hover:text-danger disabled:opacity-40"
          >
            <Eraser className="h-3 w-3" /> Clear
          </button>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={strokeCount === 0 || saving}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-[#f0a02c] bg-[#f0a02c] px-3 text-[10px] font-black uppercase tracking-wider text-[#0a0a0a] hover:bg-[#f8bf59] disabled:opacity-40"
        >
          <Check className="h-3.5 w-3.5" />
          {saving ? "Saving…" : "Save Drawn Signature"}
        </button>
      </div>
    </div>
  );
}
