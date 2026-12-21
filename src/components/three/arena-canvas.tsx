"use client";

import React, { Component, useEffect, useSyncExternalStore, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { getGPUTier } from "detect-gpu";
import { X } from "lucide-react";
import Particles, { ParticlesProvider } from "@tsparticles/react";
import { loadSlim } from "@tsparticles/slim";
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

function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => true,
  );
}

function AmbientEmbersBackdrop() {
  const prefersReduced = usePrefersReducedMotion();

  return (
    <div
      className="fixed inset-0 -z-10 overflow-hidden bg-night editorial-grid-lines"
      aria-hidden="true"
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_75%_25%,rgba(215,38,61,0.12),rgba(18,165,148,0.06)_45%,rgba(13,11,20,0.98)_82%)]" />
      {!prefersReduced ? (
        <ParticlesProvider
          init={async (engine) => {
            await loadSlim(engine);
          }}
        >
          <Particles
            id="arena-embers"
            options={{
              fpsLimit: 30,
              background: { color: "transparent" },
              particles: {
                number: { value: 22 },
                color: { value: ["#C59B45", "#D7263D", "#12A594"] },
                opacity: { value: { min: 0.12, max: 0.48 } },
                size: { value: { min: 1, max: 2.2 } },
                move: {
                  enable: true,
                  speed: 0.45,
                  direction: "top",
                  outModes: { default: "out" },
                },
              },
            }}
            className="absolute inset-0"
          />
        </ParticlesProvider>
      ) : null}
    </div>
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
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, [show3DArena, liteMode, setScrollProgress]);

  // Keep Admin fast 2D; render crisp illustrated editorial hero by default until user opens 3D Arena
  if (!mounted || liteMode || !show3DArena || pathname.startsWith("/admin")) {
    return <AmbientEmbersBackdrop />;
  }

  return (
    <WebGLErrorBoundary fallback={<AmbientEmbersBackdrop />}>
      <div
        className="fixed inset-0 z-50 bg-night"
        role="dialog"
        aria-modal="true"
        aria-label="Interactive 3D Charminar night arena"
      >
        <CharminarScene quality={qualityTier} />
        <div className="pointer-events-none fixed inset-x-0 top-0 flex items-center justify-between p-4 sm:p-6">
          <div className="border brass-rule bg-night/85 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-ivory">
            Drag Trophy / Fighters · Click Any Minaret to Filter Games
          </div>
          <button
            type="button"
            onClick={() => setShow3DArena(false)}
            aria-label="Close 3D Arena"
            className="pointer-events-auto inline-flex items-center gap-2 chamfer-sm bg-lac px-4 py-2 font-display text-xs font-bold uppercase tracking-[0.16em] text-ivory hover:bg-lac-bright cursor-pointer"
          >
            <X className="h-4 w-4" /> Exit 3D
          </button>
        </div>
      </div>
    </WebGLErrorBoundary>
  );
}
