"use client";

import React, { Component, useEffect, useSyncExternalStore, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { getGPUTier } from "detect-gpu";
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

function LiteEmbersBackdrop() {
  const prefersReduced = usePrefersReducedMotion();

  return (
    <div
      className="fixed inset-0 -z-10 overflow-hidden bg-night brass-grid-bg"
      aria-hidden="true"
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_20%,rgba(215,38,61,0.16),rgba(18,165,148,0.08)_40%,rgba(13,11,20,0.96)_80%)]" />
      {!prefersReduced ? (
        <ParticlesProvider init={async (engine) => { await loadSlim(engine); }}>
          <Particles
            id="arena-embers"
            options={{
              fpsLimit: 30,
              background: { color: "transparent" },
              particles: {
                number: { value: 24 },
                color: { value: ["#C59B45", "#D7263D", "#12A594"] },
                opacity: { value: { min: 0.15, max: 0.55 } },
                size: { value: { min: 1, max: 2.5 } },
                move: {
                  enable: true,
                  speed: 0.6,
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
  const qualityTier = useArenaStore((s) => s.qualityTier);
  const hasAutoDetected = useArenaStore((s) => s.hasAutoDetectedGpu);
  const setCameraStop = useArenaStore((s) => s.setCameraStop);
  const setQualityTier = useArenaStore((s) => s.setQualityTier);
  const setLiteMode = useArenaStore((s) => s.setLiteMode);
  const setHasAutoDetected = useArenaStore((s) => s.setHasAutoDetectedGpu);
  const setScrollProgress = useArenaStore((s) => s.setScrollProgress);
  const mounted = useIsClient();

  // Sync camera stop with URL route
  useEffect(() => {
    setCameraStop(routeToCameraStop(pathname));
  }, [pathname, setCameraStop]);

  // Automatic GPU tier detection on first visit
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

  // Scroll flies the camera along the home courtyard
  useEffect(() => {
    if (liteMode) return;
    const onScroll = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setScrollProgress(Math.min(1, Math.max(0, window.scrollY / maxScroll)));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, [liteMode, setScrollProgress]);

  // Admin stays crisp, fast 2D for mobile administration speed
  const disable3D = !mounted || liteMode || pathname.startsWith("/admin");

  if (disable3D) {
    return <LiteEmbersBackdrop />;
  }

  return (
    <WebGLErrorBoundary fallback={<LiteEmbersBackdrop />}>
      <div
        className="fixed inset-0 z-0 pointer-events-auto"
        aria-label="Interactive 3D Charminar night arena"
      >
        <CharminarScene quality={qualityTier} />
        <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_center,transparent_36%,rgba(13,11,20,0.62)_100%)]" />
      </div>
    </WebGLErrorBoundary>
  );
}
