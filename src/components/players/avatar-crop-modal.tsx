"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Crop, Move, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatAspectRatioLabel, isSquareImageRatio } from "@/lib/image-crop";

interface CropBox {
  /** Square side length in natural image pixels. */
  size: number;
  x: number;
  y: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}

export function AvatarCropModal({
  file,
  outputSize = 512,
  onConfirm,
  onCancel,
}: {
  file: File;
  outputSize?: number;
  onConfirm: (croppedFile: File, summary: string) => void;
  onCancel: () => void;
}) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [decodeErr, setDecodeErr] = useState<string | null>(null);
  /** Crop size as a percentage (35..100) of the image's shorter side. */
  const [sizePct, setSizePct] = useState(100);
  /** Normalized slide positions (0..100) inside the remaining slack along X and Y. */
  const [slideX, setSlideX] = useState(50);
  const [slideY, setSlideY] = useState(20);
  const [exporting, setExporting] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startSlideX: number;
    startSlideY: number;
    stageW: number;
    stageH: number;
    maxX: number;
    maxY: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (!active) return;
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if (!w || !h) {
        setDecodeErr("Could not read image dimensions.");
        return;
      }
      setObjectUrl(url);
      setNatural({ w, h });
      setSizePct(100);
      setSlideX(50);
      setSlideY(h > w ? 20 : 50);
    };
    img.onerror = () => {
      if (active) setDecodeErr("Could not decode the selected image file.");
    };
    img.src = url;
    return () => {
      active = false;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const cropBox = useMemo<CropBox | null>(() => {
    if (!natural) return null;
    const minSide = Math.min(natural.w, natural.h);
    const size = Math.max(1, Math.round((minSide * clamp(sizePct, 35, 100)) / 100));
    const maxX = Math.max(0, natural.w - size);
    const maxY = Math.max(0, natural.h - size);
    const x = Math.round((maxX * clamp(slideX, 0, 100)) / 100);
    const y = Math.round((maxY * clamp(slideY, 0, 100)) / 100);
    return { size, x, y };
  }, [natural, sizePct, slideX, slideY]);

  const isNonSquare = natural ? !isSquareImageRatio(natural.w, natural.h) : false;
  const ratioLabel = natural ? formatAspectRatioLabel(natural.w, natural.h) : "";
  const canSlideX = Boolean(natural && cropBox && natural.w - cropBox.size > 1);
  const canSlideY = Boolean(natural && cropBox && natural.h - cropBox.size > 1);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!natural || !cropBox || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const maxX = natural.w - cropBox.size;
    const maxY = natural.h - cropBox.size;
    if (maxX <= 1 && maxY <= 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startSlideX: slideX,
      startSlideY: slideY,
      stageW: rect.width,
      stageH: rect.height,
      maxX,
      maxY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || !natural || drag.pointerId !== e.pointerId) return;
    const dxPx = e.clientX - drag.startClientX;
    const dyPx = e.clientY - drag.startClientY;
    if (drag.maxX > 1 && drag.stageW > 0) {
      const dxNat = (dxPx / drag.stageW) * natural.w;
      const pctDelta = (dxNat / drag.maxX) * 100;
      setSlideX(Math.round(clamp(drag.startSlideX + pctDelta, 0, 100)));
    }
    if (drag.maxY > 1 && drag.stageH > 0) {
      const dyNat = (dyPx / drag.stageH) * natural.h;
      const pctDelta = (dyNat / drag.maxY) * 100;
      setSlideY(Math.round(clamp(drag.startSlideY + pctDelta, 0, 100)));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  const handleConfirm = async () => {
    if (!objectUrl || !natural || !cropBox) return;
    setExporting(true);
    setDecodeErr(null);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Could not load image for cropping."));
        el.src = objectUrl;
      });

      const canvas = document.createElement("canvas");
      canvas.width = outputSize;
      canvas.height = outputSize;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Browser canvas is unavailable.");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      if (file.type === "image/png") {
        ctx.clearRect(0, 0, outputSize, outputSize);
      }
      ctx.drawImage(
        img,
        cropBox.x,
        cropBox.y,
        cropBox.size,
        cropBox.size,
        0,
        0,
        outputSize,
        outputSize,
      );

      let mime: "image/png" | "image/webp" | "image/jpeg" =
        file.type === "image/png" ? "image/png" : "image/webp";
      let ext: "png" | "webp" | "jpg" = mime === "image/png" ? "png" : "webp";
      let blob = await canvasToBlob(canvas, mime, mime === "image/png" ? 1 : 0.9);
      if (mime === "image/png" && blob && blob.size > 4.5 * 1024 * 1024) {
        mime = "image/webp";
        ext = "webp";
        blob = await canvasToBlob(canvas, mime, 0.9);
      }
      if (!blob || blob.type !== mime) {
        mime = "image/jpeg";
        ext = "jpg";
        blob = await canvasToBlob(canvas, mime, 0.9);
      }
      if (!blob) throw new Error("Could not export cropped 1:1 photo.");

      const baseName = file.name.replace(/\.[^.]+$/, "") || "avatar";
      const outFile = new File([blob], `${baseName}-1x1-${outputSize}x${outputSize}.${ext}`, {
        type: mime,
      });
      const kb = Math.round(outFile.size / 1024);
      onConfirm(
        outFile,
        `Cropped from ${natural.w}×${natural.h} (${ratioLabel}) to ${outputSize}×${outputSize} (1:1, ${ext.toUpperCase()}, ${kb} KB).`,
      );
    } catch (err) {
      setDecodeErr(err instanceof Error ? err.message : "Failed to crop image.");
      setExporting(false);
    }
  };

  if (typeof document === "undefined") return null;

  const boxLeftPct = natural && cropBox ? (cropBox.x / natural.w) * 100 : 0;
  const boxTopPct = natural && cropBox ? (cropBox.y / natural.h) * 100 : 0;
  const boxWidthPct = natural && cropBox ? (cropBox.size / natural.w) * 100 : 100;
  const boxHeightPct = natural && cropBox ? (cropBox.size / natural.h) * 100 : 100;

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Crop profile photo to 1:1 square"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden border-2 border-brass bg-night-elevated shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b brass-hairline bg-night px-5 py-4">
          <div className="space-y-1">
            <h3 className="flex items-center gap-2 font-display text-lg uppercase text-ivory">
              <Crop className="h-4 w-4 text-brass" /> Crop Profile Photo to 1:1
            </h3>
            <p className="text-xs text-ivory-muted">
              {natural ? (
                isNonSquare ? (
                  <>
                    Profile photos must be <strong className="text-ivory">1:1 square ratio</strong>. Your image is{" "}
                    <strong className="text-brass">
                      {natural.w}×{natural.h} ({ratioLabel})
                    </strong>
                    . Drag the square box or use the sliders to select the exact area to keep.
                  </>
                ) : (
                  <>
                    Image is already <strong className="text-success">1:1 ({natural.w}×{natural.h})</strong>. Adjust the frame if you want to zoom in, or confirm below.
                  </>
                )
              ) : (
                "Loading your image..."
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="border border-line bg-night-elevated p-1.5 text-ivory-muted hover:border-brass hover:text-ivory cursor-pointer"
            aria-label="Close crop dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {decodeErr ? (
            <div className="border border-danger/60 bg-danger-bg px-4 py-3 text-xs text-danger">
              {decodeErr}
            </div>
          ) : null}

          {/* Crop Stage */}
          {objectUrl && natural && cropBox ? (
            <div className="grid gap-5 sm:grid-cols-12 items-center">
              <div className="sm:col-span-8 flex justify-center bg-black/70 border border-line p-3">
                <div
                  ref={stageRef}
                  className="relative max-h-[340px] max-w-full overflow-hidden select-none touch-none"
                  style={{
                    aspectRatio: `${natural.w} / ${natural.h}`,
                    width: natural.w >= natural.h ? "100%" : "auto",
                    height: natural.h > natural.w ? "320px" : "auto",
                  }}
                >
                  <img
                    src={objectUrl}
                    alt="Crop source"
                    className="block h-full w-full pointer-events-none select-none"
                    draggable={false}
                  />
                  {/* Draggable 1:1 crop frame */}
                  <div
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    className={`absolute border-2 border-brass ${
                      canSlideX || canSlideY ? "cursor-move" : "cursor-default"
                    }`}
                    style={{
                      left: `${boxLeftPct}%`,
                      top: `${boxTopPct}%`,
                      width: `${boxWidthPct}%`,
                      height: `${boxHeightPct}%`,
                      boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.68)",
                    }}
                  >
                    {/* Rule-of-thirds guides */}
                    <span className="pointer-events-none absolute inset-y-0 left-1/3 w-px bg-white/35" />
                    <span className="pointer-events-none absolute inset-y-0 left-2/3 w-px bg-white/35" />
                    <span className="pointer-events-none absolute inset-x-0 top-1/3 h-px bg-white/35" />
                    <span className="pointer-events-none absolute inset-x-0 top-2/3 h-px bg-white/35" />
                    {/* Corner brackets */}
                    <span className="pointer-events-none absolute -top-0.5 -left-0.5 h-3.5 w-3.5 border-t-4 border-l-4 border-brass" />
                    <span className="pointer-events-none absolute -top-0.5 -right-0.5 h-3.5 w-3.5 border-t-4 border-r-4 border-brass" />
                    <span className="pointer-events-none absolute -bottom-0.5 -left-0.5 h-3.5 w-3.5 border-b-4 border-l-4 border-brass" />
                    <span className="pointer-events-none absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 border-b-4 border-r-4 border-brass" />
                    <span className="pointer-events-none absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 bg-black/75 px-1.5 py-0.5 font-mono text-[9px] font-bold text-brass">
                      <Move className="h-2.5 w-2.5" /> 1:1
                    </span>
                  </div>
                </div>
              </div>

              {/* Live 1:1 Output Preview */}
              <div className="sm:col-span-4 flex flex-col items-center gap-3">
                <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ivory-muted">
                  Final 1:1 Preview
                </div>
                <div className="relative h-32 w-32 overflow-hidden border-2 border-brass bg-night">
                  <img
                    src={objectUrl}
                    alt="1:1 cropped preview"
                    className="absolute max-w-none pointer-events-none"
                    style={{
                      width: `${(natural.w / cropBox.size) * 100}%`,
                      height: `${(natural.h / cropBox.size) * 100}%`,
                      left: `${-(cropBox.x / cropBox.size) * 100}%`,
                      top: `${-(cropBox.y / cropBox.size) * 100}%`,
                    }}
                    draggable={false}
                  />
                </div>
                <div className="font-mono text-[11px] text-brass text-center tabular-nums">
                  Crop: {cropBox.size}×{cropBox.size} px
                  <br />
                  Saved as {outputSize}×{outputSize} (1:1)
                </div>
              </div>
            </div>
          ) : null}

          {/* Sliders */}
          {natural && cropBox ? (
            <div className="grid gap-3 border border-line bg-night p-4 sm:grid-cols-3">
              <label className="block space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-ivory-muted">
                  <span>Crop Size (Zoom)</span>
                  <span className="font-mono text-brass tabular-nums">{sizePct}%</span>
                </div>
                <input
                  type="range"
                  min={35}
                  max={100}
                  step={1}
                  value={sizePct}
                  onChange={(e) => setSizePct(Number(e.target.value))}
                  aria-label="Crop square size"
                  className="w-full accent-brass cursor-pointer"
                />
              </label>

              <label className="block space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-ivory-muted">
                  <span>Slide Left / Right</span>
                  <span className="font-mono text-brass tabular-nums">{slideX}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  disabled={!canSlideX}
                  value={slideX}
                  onChange={(e) => setSlideX(Number(e.target.value))}
                  aria-label="Slide crop horizontally"
                  className="w-full accent-brass cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                />
              </label>

              <label className="block space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-ivory-muted">
                  <span>Slide Up / Down</span>
                  <span className="font-mono text-brass tabular-nums">{slideY}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  disabled={!canSlideY}
                  value={slideY}
                  onChange={(e) => setSlideY(Number(e.target.value))}
                  aria-label="Slide crop vertically"
                  className="w-full accent-brass cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                />
              </label>
            </div>
          ) : null}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t brass-hairline bg-night px-5 py-3.5">
          <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={exporting}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="brass"
            size="sm"
            disabled={!natural || !cropBox || exporting}
            onClick={() => void handleConfirm()}
          >
            <Crop className="h-3.5 w-3.5" />
            {exporting ? "Cropping..." : "Crop to 1:1 & Upload"}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
