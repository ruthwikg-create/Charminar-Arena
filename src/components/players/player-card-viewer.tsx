"use client";

import { useState } from "react";
import { Columns2, Download, Lock, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OfficialPlayerCard } from "@/components/players/official-player-card";
import { downloadPlayerCardPng } from "@/lib/player-card-canvas";
import type { ResolvedPlayerCard } from "@/lib/player-card";

type ViewMode = "flip" | "side";

export function PlayerCardViewer({ card }: { card: ResolvedPlayerCard }) {
  const [viewMode, setViewMode] = useState<ViewMode>("flip");
  const [side, setSide] = useState<"front" | "back">("front");
  const [downloading, setDownloading] = useState<"front" | "back" | "both" | null>(null);
  const [status, setStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const handleDownload = async (target: "front" | "back" | "both") => {
    setDownloading(target);
    setStatus(null);
    try {
      if (target === "front" || target === "both") {
        await downloadPlayerCardPng(card, "front");
      }
      if (target === "both") {
        await new Promise((r) => setTimeout(r, 350));
      }
      if (target === "back" || target === "both") {
        await downloadPlayerCardPng(card, "back");
      }
      setStatus({
        kind: "ok",
        text:
          target === "both"
            ? "Downloaded Front & Back PNG cards (1080×1350)."
            : `Downloaded ${target === "front" ? "Front" : "Back"} PNG card (1080×1350).`,
      });
    } catch (err) {
      setStatus({
        kind: "err",
        text: err instanceof Error ? err.message : "Could not export player card image.",
      });
    } finally {
      setDownloading(null);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 border-b brass-hairline pb-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display font-black text-2xl text-ivory">
              Official Player Card
            </h2>
            <span className="inline-flex items-center gap-1 border border-brand/60 bg-brand-tint px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-strong">
              <Lock className="h-3 w-3" /> Private · Only visible to you
            </span>
          </div>
          <p className="text-xs text-ivory-muted">
            Preview both sides of your esports card and download high-resolution 1080×1350 PNG files.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode("flip")}
            className={`inline-flex h-8 items-center gap-1.5 border px-3 text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-colors ${
              viewMode === "flip"
                ? "border-brand bg-brand text-brand-ink"
                : "border-line bg-night-elevated text-ivory-muted hover:border-brass"
            }`}
          >
            <RotateCw className="h-3 w-3" /> Flip View
          </button>
          <button
            type="button"
            onClick={() => setViewMode("side")}
            className={`inline-flex h-8 items-center gap-1.5 border px-3 text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-colors ${
              viewMode === "side"
                ? "border-brand bg-brand text-brand-ink"
                : "border-line bg-night-elevated text-ivory-muted hover:border-brass"
            }`}
          >
            <Columns2 className="h-3 w-3" /> Side-by-Side
          </button>
        </div>
      </div>

      <div className="border brass-hairline bg-night-elevated p-5 sm:p-8 space-y-6">
        {viewMode === "flip" ? (
          <div className="flex flex-col items-center gap-5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSide("front")}
                className={`h-8 border px-4 text-[10px] font-bold uppercase tracking-[0.18em] cursor-pointer transition-colors ${
                  side === "front"
                    ? "border-brand bg-brand text-brand-ink"
                    : "border-line bg-night text-ivory-muted hover:border-brass"
                }`}
              >
                Front Side
              </button>
              <button
                type="button"
                onClick={() => setSide("back")}
                className={`h-8 border px-4 text-[10px] font-bold uppercase tracking-[0.18em] cursor-pointer transition-colors ${
                  side === "back"
                    ? "border-brand bg-brand text-brand-ink"
                    : "border-line bg-night text-ivory-muted hover:border-brass"
                }`}
              >
                Back Side
              </button>
              <button
                type="button"
                onClick={() => setSide((s) => (s === "front" ? "back" : "front"))}
                className="inline-flex h-8 items-center gap-1.5 border border-line bg-night px-3 text-[10px] font-bold uppercase tracking-wider text-ivory hover:border-brass cursor-pointer"
                aria-label="Flip player card"
              >
                <RotateCw className="h-3 w-3" /> Flip
              </button>
            </div>

            <div
              className="w-full max-w-[380px] cursor-pointer"
              style={{ perspective: "1400px" }}
              onClick={() => setSide((s) => (s === "front" ? "back" : "front"))}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setSide((s) => (s === "front" ? "back" : "front"));
                }
              }}
              aria-label={`Showing ${side} side of player card. Click to flip.`}
            >
              <div
                className="relative w-full transition-transform duration-500 ease-out motion-reduce:transition-none"
                style={{
                  transformStyle: "preserve-3d",
                  transform: side === "back" ? "rotateY(180deg)" : "rotateY(0deg)",
                }}
              >
                <div style={{ backfaceVisibility: "hidden" }}>
                  <OfficialPlayerCard card={card} side="front" className="border border-white/15" />
                </div>
                <div
                  className="absolute inset-0"
                  style={{
                    backfaceVisibility: "hidden",
                    transform: "rotateY(180deg)",
                  }}
                >
                  <OfficialPlayerCard card={card} side="back" className="border border-white/15" />
                </div>
              </div>
            </div>
            <p className="text-[11px] text-ivory-muted">
              Click the card to flip between Front and Back.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-ivory-muted">
                Front Side
              </div>
              <OfficialPlayerCard card={card} side="front" className="border border-white/15" />
            </div>
            <div className="space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-ivory-muted">
                Back Side
              </div>
              <OfficialPlayerCard card={card} side="back" className="border border-white/15" />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3 border-t brass-hairline pt-5">
          <Button
            type="button"
            variant="brass"
            size="sm"
            disabled={downloading !== null}
            onClick={() => void handleDownload("front")}
          >
            <Download className="h-3.5 w-3.5" />
            {downloading === "front" ? "Preparing..." : "Download Front (PNG)"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={downloading !== null}
            onClick={() => void handleDownload("back")}
          >
            <Download className="h-3.5 w-3.5" />
            {downloading === "back" ? "Preparing..." : "Download Back (PNG)"}
          </Button>
          <Button
            type="button"
            variant="teal"
            size="sm"
            disabled={downloading !== null}
            onClick={() => void handleDownload("both")}
          >
            <Download className="h-3.5 w-3.5" />
            {downloading === "both" ? "Exporting both..." : "Download Both"}
          </Button>
        </div>

        {status ? (
          <p
            role="status"
            className={`text-center text-xs font-medium ${
              status.kind === "ok" ? "text-success" : "text-danger"
            }`}
          >
            {status.text}
          </p>
        ) : null}
      </div>
    </section>
  );
}
