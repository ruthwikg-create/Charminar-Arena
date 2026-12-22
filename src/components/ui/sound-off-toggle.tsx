"use client";

import { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { useArenaStore } from "@/store/arena-store";
import { syncMusicPlayback, unlockAudio } from "@/lib/sound";

const COOKIE_STORAGE_KEY = "charminar-cookie-consent-v1";

/**
 * Bottom-right floating SOUND OFF / SOUND ON toggle.
 * Starts strictly muted ("SOUND OFF") until the user explicitly taps.
 * Shifts cleanly upward when the cookie consent bar is visible so controls never overlap.
 */
export function SoundOffToggle({
  offLabel = "Sound Off",
  onLabel = "Sound On",
}: {
  offLabel?: string;
  onLabel?: string;
}) {
  const musicMuted = useArenaStore((s) => s.musicMuted);
  const sfxMuted = useArenaStore((s) => s.sfxMuted);
  const toggleMusicMuted = useArenaStore((s) => s.toggleMusicMuted);
  const toggleSfxMuted = useArenaStore((s) => s.toggleSfxMuted);
  const [cookieBarLikelyOpen, setCookieBarLikelyOpen] = useState(false);

  useEffect(() => {
    const syncCookieOffset = () => {
      try {
        setCookieBarLikelyOpen(!window.localStorage.getItem(COOKIE_STORAGE_KEY));
      } catch {
        setCookieBarLikelyOpen(false);
      }
    };
    const t = setTimeout(syncCookieOffset, 0);
    window.addEventListener("charminar:cookies-updated", syncCookieOffset);
    return () => {
      clearTimeout(t);
      window.removeEventListener("charminar:cookies-updated", syncCookieOffset);
    };
  }, []);

  const isSoundOff = musicMuted && sfxMuted;

  const handleToggle = async () => {
    if (isSoundOff) {
      if (musicMuted) toggleMusicMuted();
      if (sfxMuted) toggleSfxMuted();
      await unlockAudio();
      await syncMusicPlayback();
    } else {
      if (!musicMuted) toggleMusicMuted();
      if (!sfxMuted) toggleSfxMuted();
      await syncMusicPlayback();
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleToggle()}
      aria-pressed={!isSoundOff}
      aria-label={isSoundOff ? "Sound off — tap to enable sound" : "Sound on — tap to mute sound"}
      data-testid="sound-off-toggle"
      className={`fixed right-4 z-[60] h-10 px-3 bg-[#0c0c10] border border-white/20 hover:border-white rounded-sm text-[11px] font-display uppercase text-white inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-lg ${
        cookieBarLikelyOpen ? "bottom-[138px] sm:bottom-[110px]" : "bottom-4"
      }`}
    >
      {isSoundOff ? (
        <VolumeX className="h-3.5 w-3.5 text-[#98a2b3]" aria-hidden="true" />
      ) : (
        <Volume2 className="h-3.5 w-3.5 text-[var(--figma-gold)]" aria-hidden="true" />
      )}
      <span>{isSoundOff ? offLabel : onLabel}</span>
    </button>
  );
}
