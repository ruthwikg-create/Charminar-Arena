"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export type QualityTier = "low" | "medium" | "high";

export type CameraStopKey =
  | "home"
  | "tournaments"
  | "details"
  | "register"
  | "matches"
  | "leaderboards"
  | "brackets"
  | "teams"
  | "players"
  | "schedule"
  | "gallery"
  | "news"
  | "contact"
  | "privacy"
  | "admin"
  | "minaret-bgmi"
  | "minaret-codm"
  | "minaret-ffmax"
  | "minaret-fl84";

interface ArenaState {
  cameraStop: CameraStopKey;
  scrollProgress: number;
  qualityTier: QualityTier;
  liteMode: boolean;
  show3DArena: boolean;
  hasAutoDetectedGpu: boolean;
  musicMuted: boolean;
  sfxMuted: boolean;
  audioUnlocked: boolean;
  sceneReady: boolean;
  sceneProgress: number;
  activeMinaretGame: string | null;
  setCameraStop: (stop: CameraStopKey) => void;
  setScrollProgress: (p: number) => void;
  setQualityTier: (tier: QualityTier) => void;
  setLiteMode: (lite: boolean) => void;
  setShow3DArena: (show: boolean) => void;
  setHasAutoDetectedGpu: (done: boolean) => void;
  toggleMusicMuted: () => void;
  toggleSfxMuted: () => void;
  setAudioUnlocked: (unlocked: boolean) => void;
  setSceneReady: (ready: boolean) => void;
  setSceneProgress: (progress: number) => void;
  setActiveMinaretGame: (slug: string | null) => void;
}

export const useArenaStore = create<ArenaState>()(
  persist(
    (set) => ({
      cameraStop: "home",
      scrollProgress: 0,
      qualityTier: "medium",
      liteMode: false,
      show3DArena: false,
      hasAutoDetectedGpu: false,
      musicMuted: true,
      sfxMuted: false,
      audioUnlocked: false,
      sceneReady: false,
      sceneProgress: 0,
      activeMinaretGame: null,
      setCameraStop: (cameraStop) => set({ cameraStop }),
      setScrollProgress: (scrollProgress) => set({ scrollProgress }),
      setQualityTier: (qualityTier) => set({ qualityTier }),
      setLiteMode: (liteMode) => set({ liteMode }),
      setShow3DArena: (show3DArena) => set({ show3DArena }),
      setHasAutoDetectedGpu: (hasAutoDetectedGpu) => set({ hasAutoDetectedGpu }),
      toggleMusicMuted: () => set((s) => ({ musicMuted: !s.musicMuted })),
      toggleSfxMuted: () => set((s) => ({ sfxMuted: !s.sfxMuted })),
      setAudioUnlocked: (audioUnlocked) => set({ audioUnlocked }),
      setSceneReady: (sceneReady) => set({ sceneReady }),
      setSceneProgress: (sceneProgress) => set({ sceneProgress }),
      setActiveMinaretGame: (activeMinaretGame) => set({ activeMinaretGame }),
    }),
    {
      name: "charminar-arena-prefs-v1",
      partialize: (state) => ({
        liteMode: state.liteMode,
        musicMuted: state.musicMuted,
        sfxMuted: state.sfxMuted,
      }),
    },
  ),
);

export function routeToCameraStop(pathname: string): CameraStopKey {
  if (pathname === "/") return "home";
  if (pathname.startsWith("/tournaments/")) return "details";
  if (pathname.startsWith("/tournaments")) return "tournaments";
  if (pathname.startsWith("/register")) return "register";
  if (pathname.startsWith("/my-matches")) return "matches";
  if (pathname.startsWith("/leaderboards")) return "leaderboards";
  if (pathname.startsWith("/brackets")) return "brackets";
  if (pathname.startsWith("/teams")) return "teams";
  if (pathname.startsWith("/players")) return "players";
  if (pathname.startsWith("/schedule")) return "schedule";
  if (pathname.startsWith("/gallery")) return "gallery";
  if (pathname.startsWith("/news")) return "news";
  if (pathname.startsWith("/contact")) return "contact";
  if (pathname.startsWith("/privacy")) return "privacy";
  if (pathname.startsWith("/admin")) return "admin";
  return "home";
}
