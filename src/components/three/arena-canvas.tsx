"use client";

import React, { Component, useEffect, useSyncExternalStore, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { getGPUTier } from "detect-gpu";
import { X } from "lucide-react";
import { routeToCameraStop, useArenaStore } from "@/store/arena-store";

const CharminarScene = dynamic(() => import("./charminar-scene"), {
  ssr: false,
  loading: () => null,
});

class WebGLErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  override state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  override render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

const emptySubscribe = () => () => {};

function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

function AmbientEmbersBackdrop() {
  return (
    <div
      className="fixed inset-0 -z-10 overflow-hidden bg-white"
      aria-hidden="true"
    />
  );
}

export function ArenaCanvas() {
  const pathname = usePathname();
  const liteMode = useArenaStore((s) => s.liteMode);
  const show3DArena = useArenaStore((s) => s.show3DArena);
  const qualityTier = useArenaStore((s) => s.qualityTier);
  const hasAutoDetected = useArenaStore((s) => s.hasAutoDetectedGpu);
  const setCameraStop = useArenaStore((s) => s.setCameraStop);
  const setQualityTier = useArenaStore((s) => s.setQualityTier);
  const setLiteMode = useArenaStore((s) => s.setLiteMode);
  const setShow3DArena = useArenaStore((s) => s.setShow3DArena);
  const setHasAutoDetected = useArenaStore((s) => s.setHasAutoDetectedGpu);
  const setScrollProgress = useArenaStore((s) => s.setScrollProgress);
  const mounted = useIsClient();

  useEffect(() => {
    setCameraStop(routeToCameraStop(pathname));
  }, [pathname, setCameraStop]);

  useEffect(() => {
    if (hasAutoDetected) return;
    let cancelled = false;
    void getGPUTier({ benchmarksURL: "/benchmarks" })
      .then((res) => {
        if (cancelled) return;
        if (res.tier <= 0) {
          setQualityTier("low");
          setLiteMode(true);
        } else if (res.tier === 1) {
          setQualityTier("low");
        } else if (res.tier === 2) {
          setQualityTier("medium");
        } else {
          setQualityTier("high");
        }
        setHasAutoDetected(true);
      })
      .catch(() => {
        if (!cancelled) {
          setQualityTier("low");
          setHasAutoDetected(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [hasAutoDetected, setHasAutoDetected, setLiteMode, setQualityTier]);

  useEffect(() => {
    if (!show3DArena || liteMode) return;
    const onScroll = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setScrollProgress(Math.min(1, Math.max(0, window.scrollY / maxScroll)));
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShow3DArena(false);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", onKeyDown);
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [show3DArena, liteMode, setScrollProgress, setShow3DArena]);

  // Keep Admin fast 2D; render crisp illustrated editorial hero by default until user opens 3D Arena
  if (!mounted || liteMode || !show3DArena || pathname.startsWith("/admin")) {
    return <AmbientEmbersBackdrop />;
  }

  return (
    <WebGLErrorBoundary fallback={<AmbientEmbersBackdrop />}>
      <div
        className="fixed inset-0 z-50 bg-[#181c20] text-white"
        role="dialog"
        aria-modal="true"
        aria-label="Interactive 3D Charminar night arena"
      >
        <CharminarScene quality={qualityTier} />
        <div className="pointer-events-none fixed inset-x-0 top-0 flex items-center justify-between p-4 sm:p-6">
          <div className="border border-[#f0a02c] bg-[#181c20]/90 px-4 py-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#f0a02c]">
            Drag Trophy / Fighters · Click Any Minaret to Filter Games
          </div>
          <button
            type="button"
            onClick={() => setShow3DArena(false)}
            aria-label="Close 3D Arena"
            className="pointer-events-auto inline-flex items-center gap-2 border border-[#f0a02c] bg-[#f0a02c] px-4 py-2 font-display text-xs font-bold uppercase tracking-[0.14em] text-[#14171a] hover:bg-[#f8b84e] hover:border-white cursor-pointer"
          >
            <X className="h-4 w-4" /> Exit 3D
          </button>
        </div>
      </div>
    </WebGLErrorBoundary>
  );
}
