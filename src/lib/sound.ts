"use client";

import type { Howl as HowlType } from "howler";
import { useArenaStore } from "@/store/arena-store";

type ToneModule = typeof import("tone");

let toneMod: ToneModule | null = null;
let musicHowl: HowlType | null = null;
let ambientAttempted = false;

/**
 * Ambient music slot: place a licensed commercial-use track at
 * `/public/audio/arena-ambient.mp3` (see CREDITS.md & README.md).
 * Howler loads it strictly after a user tap. If absent, silently skips.
 */
export async function unlockAudio(): Promise<void> {
  const store = useArenaStore.getState();
  if (!store.audioUnlocked) {
    try {
      toneMod = await import("tone");
      await toneMod.start();
      store.setAudioUnlocked(true);
    } catch {
      // Browser blocked audio context; will retry on next gesture
      return;
    }
  }
  syncMusicPlayback();
}

export async function syncMusicPlayback(): Promise<void> {
  const { audioUnlocked, musicMuted } = useArenaStore.getState();
  if (!audioUnlocked) return;

  if (musicMuted) {
    musicHowl?.pause();
    return;
  }

  if (!ambientAttempted) {
    ambientAttempted = true;
    try {
      const { Howl } = await import("howler");
      musicHowl = new Howl({
        src: ["/audio/arena-ambient.mp3"],
        loop: true,
        volume: 0.22,
        html5: true,
        onloaderror: () => {
          // Optional music file not yet placed — fail quietly without console spam
          musicHowl = null;
        },
      });
    } catch {
      musicHowl = null;
    }
  }

  if (musicHowl && !musicHowl.playing()) {
    musicHowl.play();
  }
}

export async function playSfx(
  kind: "hover" | "click" | "navigate" | "success" | "error",
): Promise<void> {
  const { audioUnlocked, sfxMuted } = useArenaStore.getState();
  if (!audioUnlocked || sfxMuted) return;

  try {
    if (!toneMod) toneMod = await import("tone");
    const synth = new toneMod.PolySynth(toneMod.Synth, {
      oscillator: { type: kind === "error" ? "sawtooth" : "triangle" },
      envelope: { attack: 0.005, decay: 0.09, sustain: 0.0, release: 0.14 },
      volume: -18,
    }).toDestination();

    const now = toneMod.now();
    switch (kind) {
      case "hover":
        synth.triggerAttackRelease("E5", "32n", now);
        break;
      case "click":
        synth.triggerAttackRelease(["A4", "E5"], "16n", now);
        break;
      case "navigate":
        synth.triggerAttackRelease("C4", "16n", now);
        synth.triggerAttackRelease("G4", "16n", now + 0.06);
        break;
      case "success":
        synth.triggerAttackRelease(["C5", "E5", "G5"], "8n", now);
        break;
      case "error":
        synth.triggerAttackRelease(["F3", "Eb3"], "8n", now);
        break;
    }
    setTimeout(() => {
      synth.dispose();
    }, 650);
  } catch {
    // Audio playback failure should never disrupt UI flows
  }
}
