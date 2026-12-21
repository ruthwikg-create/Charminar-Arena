"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignInButton, UserButton, useAuth } from "@clerk/nextjs";
import { Menu, Music, Sparkles, Volume2, VolumeX, X, Zap } from "lucide-react";
import { useArenaStore } from "@/store/arena-store";
import { syncMusicPlayback, unlockAudio } from "@/lib/sound";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const NAV_LINKS = [
  { href: "/tournaments", label: "Tournaments" },
  { href: "/leaderboards", label: "Leaderboards" },
  { href: "/brackets", label: "Brackets" },
  { href: "/schedule", label: "Schedule" },
  { href: "/teams", label: "Teams" },
  { href: "/gallery", label: "Gallery" },
  { href: "/news", label: "News" },
  { href: "/contact", label: "Contact" },
];

export function SiteHeader({
  clerkEnabled,
  isAdmin,
}: {
  clerkEnabled: boolean;
  isAdmin: boolean;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const liteMode = useArenaStore((s) => s.liteMode);
  const setLiteMode = useArenaStore((s) => s.setLiteMode);
  const musicMuted = useArenaStore((s) => s.musicMuted);
  const sfxMuted = useArenaStore((s) => s.sfxMuted);
  const toggleMusicMuted = useArenaStore((s) => s.toggleMusicMuted);
  const toggleSfxMuted = useArenaStore((s) => s.toggleSfxMuted);

  const handleToggleMusic = async () => {
    toggleMusicMuted();
    await unlockAudio();
    await syncMusicPlayback();
  };

  return (
    <header className="sticky top-0 z-40 border-b brass-hairline surface-glass">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
          <img
            src="/logo.svg"
            alt="Charminar Arena"
            width={34}
            height={34}
            className="h-8 w-8 sm:h-9 sm:w-9 transition-transform duration-200 group-hover:scale-105"
          />
          <div className="leading-none">
            <div className="font-display text-sm sm:text-base tracking-wider text-ivory">
              CHARMINAR
            </div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.28em] text-brass">
              ARENA · HYD
            </div>
          </div>
        </Link>

        {/* Desktop nav */}
        <nav aria-label="Primary" className="hidden xl:flex items-center gap-5">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "text-xs font-semibold uppercase tracking-[0.14em] transition-colors",
                  active ? "text-brass" : "text-ivory/80 hover:text-ivory",
                )}
              >
                {link.label}
              </Link>
            );
          })}
          {isAdmin ? (
            <Link
              href="/admin"
              className="text-xs font-semibold uppercase tracking-[0.14em] text-lac-bright hover:text-ivory"
            >
              Admin
            </Link>
          ) : null}
        </nav>

        {/* Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setLiteMode(!liteMode)}
            title={liteMode ? "Switch to 3D Arena mode" : "Switch to Lite 2D mode"}
            aria-label={liteMode ? "Enable 3D mode" : "Enable Lite mode"}
            aria-pressed={liteMode}
            className={cn(
              "inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer",
              liteMode
                ? "border-teal/70 bg-teal/20 text-teal-bright"
                : "border-brass/40 bg-night/60 text-ivory/80 hover:border-brass",
            )}
          >
            {liteMode ? <Zap className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{liteMode ? "Lite" : "3D"}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleToggleMusic()}
            title={musicMuted ? "Unmute ambient music" : "Mute ambient music"}
            aria-label={musicMuted ? "Unmute ambient music" : "Mute ambient music"}
            aria-pressed={!musicMuted}
            className="inline-flex h-8 w-8 items-center justify-center border border-brass/35 bg-night/60 text-ivory/80 hover:border-brass hover:text-brass cursor-pointer"
          >
            <Music className={cn("h-3.5 w-3.5", musicMuted && "opacity-40")} />
          </button>

          <button
            type="button"
            onClick={toggleSfxMuted}
            title={sfxMuted ? "Unmute interface sounds" : "Mute interface sounds"}
            aria-label={sfxMuted ? "Unmute interface sounds" : "Mute interface sounds"}
            aria-pressed={!sfxMuted}
            className="inline-flex h-8 w-8 items-center justify-center border border-brass/35 bg-night/60 text-ivory/80 hover:border-brass hover:text-brass cursor-pointer"
          >
            {sfxMuted ? <VolumeX className="h-3.5 w-3.5 opacity-50" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>

          {clerkEnabled ? (
            <ClerkHeaderAuth />
          ) : (
            <Link href="/my-matches" className="hidden sm:inline-flex ml-1">
              <Button variant="outline" size="sm">
                My Matches
              </Button>
            </Link>
          )}

          <button
            type="button"
            className="xl:hidden inline-flex h-9 w-9 items-center justify-center border border-brass/40 text-ivory cursor-pointer"
            aria-label={open ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {open ? (
        <div className="xl:hidden border-t brass-hairline bg-night/98 px-4 py-4">
          <nav className="grid grid-cols-2 gap-2" aria-label="Mobile navigation">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="border border-brass/20 px-3 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-ivory hover:border-brass"
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/my-matches"
              onClick={() => setOpen(false)}
              className="border border-teal/40 bg-teal/10 px-3 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-teal-bright"
            >
              My Matches
            </Link>
            <Link
              href="/players"
              onClick={() => setOpen(false)}
              className="border border-brass/20 px-3 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-ivory"
            >
              Players
            </Link>
            {isAdmin ? (
              <Link
                href="/admin"
                onClick={() => setOpen(false)}
                className="border border-lac/60 bg-lac/15 px-3 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#ff8796]"
              >
                Admin Panel
              </Link>
            ) : null}
          </nav>
          {clerkEnabled ? <ClerkMobileAuth /> : null}
        </div>
      ) : null}
    </header>
  );
}

function ClerkHeaderAuth() {
  const { isSignedIn } = useAuth();
  return (
    <div className="hidden sm:flex items-center gap-2 ml-1">
      {!isSignedIn ? (
        <SignInButton mode="modal">
          <Button variant="outline" size="sm">
            Sign In
          </Button>
        </SignInButton>
      ) : (
        <>
          <Link
            href="/my-matches"
            className="text-xs font-semibold uppercase tracking-[0.12em] text-teal-bright hover:text-ivory mr-1"
          >
            My Matches
          </Link>
          <UserButton />
        </>
      )}
    </div>
  );
}

function ClerkMobileAuth() {
  const { isSignedIn } = useAuth();
  return (
    <div className="mt-4 flex items-center justify-between border-t brass-hairline pt-3">
      {!isSignedIn ? (
        <SignInButton mode="modal">
          <Button variant="primary" size="sm" className="w-full">
            Sign In / Create Account
          </Button>
        </SignInButton>
      ) : (
        <>
          <span className="text-xs text-ivory-muted uppercase tracking-wider">Account</span>
          <UserButton />
        </>
      )}
    </div>
  );
}
