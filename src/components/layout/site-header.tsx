"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignInButton, UserButton, useAuth } from "@clerk/nextjs";
import { ArrowUpRight, Box, Menu, Music, Volume2, VolumeX, X } from "lucide-react";
import { useArenaStore } from "@/store/arena-store";
import { syncMusicPlayback, unlockAudio } from "@/lib/sound";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/tournaments", label: "Tournaments" },
  { href: "/leaderboards", label: "Leaderboards" },
  { href: "/brackets", label: "Brackets" },
  { href: "/teams", label: "Teams" },
  { href: "/players", label: "Players" },
  { href: "/schedule", label: "Schedule" },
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
  const show3DArena = useArenaStore((s) => s.show3DArena);
  const setShow3DArena = useArenaStore((s) => s.setShow3DArena);
  const musicMuted = useArenaStore((s) => s.musicMuted);
  const sfxMuted = useArenaStore((s) => s.sfxMuted);
  const toggleMusicMuted = useArenaStore((s) => s.toggleMusicMuted);
  const toggleSfxMuted = useArenaStore((s) => s.toggleSfxMuted);

  const handleToggleMusic = async () => {
    toggleMusicMuted();
    await unlockAudio();
    await syncMusicPlayback();
  };

  const handleOpen3D = () => {
    if (liteMode) setLiteMode(false);
    setShow3DArena(!show3DArena);
  };

  return (
    <header className="sticky top-0 z-40 border-b brass-hairline surface-glass">
      <div className="flex h-14 sm:h-16 w-full items-stretch justify-between">
        {/* Left brand cell */}
        <div className="flex items-center border-r brass-hairline px-4 sm:px-6 shrink-0">
          <Link href="/" className="flex items-center gap-2.5 group">
            <img
              src="/logo.svg"
              alt="Charminar Arena"
              width={28}
              height={28}
              className="h-7 w-7 transition-transform duration-200 group-hover:scale-105"
            />
            <span className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-ivory">
              CHARMINAR
            </span>
          </Link>
        </div>

        {/* Tiny compact social/arena strip (matches Vatic header rhythm) */}
        <div className="hidden lg:flex items-center gap-3 border-r brass-hairline px-4 text-ivory/70 shrink-0">
          <button
            type="button"
            onClick={handleOpen3D}
            title="Open Interactive 3D Charminar Arena"
            aria-label={show3DArena ? "Exit 3D Arena" : "Open 3D Arena"}
            className={cn(
              "inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] transition-colors cursor-pointer",
              show3DArena ? "text-teal-bright" : "hover:text-brass",
            )}
          >
            <Box className="h-3.5 w-3.5" />
            <span>3D</span>
          </button>
          <button
            type="button"
            onClick={() => void handleToggleMusic()}
            title={musicMuted ? "Unmute music" : "Mute music"}
            aria-label={musicMuted ? "Unmute ambient music" : "Mute ambient music"}
            aria-pressed={!musicMuted}
            className="hover:text-brass cursor-pointer"
          >
            <Music className={cn("h-3.5 w-3.5", musicMuted && "opacity-40")} />
          </button>
          <button
            type="button"
            onClick={toggleSfxMuted}
            title={sfxMuted ? "Unmute SFX" : "Mute SFX"}
            aria-label={sfxMuted ? "Unmute interface sounds" : "Mute interface sounds"}
            aria-pressed={!sfxMuted}
            className="hover:text-brass cursor-pointer"
          >
            {sfxMuted ? (
              <VolumeX className="h-3.5 w-3.5 opacity-40" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {/* Center minimal uppercase navigation */}
        <nav
          aria-label="Primary"
          className="hidden xl:flex flex-1 items-center justify-center gap-7 px-4"
        >
          {NAV_LINKS.map((link) => {
            const active =
              link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] transition-colors",
                  active ? "text-ivory" : "text-ivory/60 hover:text-ivory",
                )}
              >
                {active ? <span className="h-1 w-1 rounded-full bg-ivory" /> : null}
                {link.label}
              </Link>
            );
          })}
          {isAdmin ? (
            <Link
              href="/admin"
              className="text-[11px] font-bold uppercase tracking-[0.18em] text-lac-bright hover:text-ivory"
            >
              Admin
            </Link>
          ) : null}
        </nav>

        {/* Right split-cell CTA block (exact Vatic top-right dual button treatment) */}
        <div className="flex items-stretch shrink-0">
          <div className="hidden sm:flex items-stretch">
            {clerkEnabled ? (
              <ClerkSplitAuth />
            ) : (
              <>
                <Link
                  href="/my-matches"
                  className="inline-flex items-center border-l brass-hairline px-5 text-[11px] font-bold uppercase tracking-[0.18em] text-ivory hover:bg-white/5 transition-colors"
                >
                  My Matches
                </Link>
                <Link
                  href="/tournaments"
                  className="inline-flex items-center gap-1.5 bg-lac px-6 text-[11px] font-bold uppercase tracking-[0.18em] text-ivory hover:bg-lac-bright transition-colors"
                >
                  Get Started <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="xl:hidden inline-flex w-14 items-center justify-center border-l brass-hairline text-ivory cursor-pointer hover:bg-white/5"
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
        <div className="xl:hidden border-t brass-hairline bg-night px-4 py-4">
          <nav className="grid grid-cols-2 gap-1.5" aria-label="Mobile navigation">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="border brass-hairline px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory hover:border-brass"
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/teams"
              onClick={() => setOpen(false)}
              className="border brass-hairline px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory"
            >
              Teams
            </Link>
            <Link
              href="/gallery"
              onClick={() => setOpen(false)}
              className="border brass-hairline px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory"
            >
              Gallery
            </Link>
            <Link
              href="/contact"
              onClick={() => setOpen(false)}
              className="border brass-hairline px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory"
            >
              Contact
            </Link>
            <Link
              href="/my-matches"
              onClick={() => setOpen(false)}
              className="border border-teal/50 bg-teal/15 px-3 py-2.5 text-[11px] font-bold uppercase tracking-[0.16em] text-teal-bright"
            >
              My Matches
            </Link>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                handleOpen3D();
              }}
              className="col-span-2 border border-brass/50 bg-brass/10 px-3 py-2.5 text-[11px] font-bold uppercase tracking-[0.18em] text-brass cursor-pointer"
            >
              {show3DArena ? "Exit 3D Arena" : "Open 3D Charminar Arena"}
            </button>
            {isAdmin ? (
              <Link
                href="/admin"
                onClick={() => setOpen(false)}
                className="col-span-2 border border-lac bg-lac/20 px-3 py-2.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#ff9aa7] text-center"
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

function ClerkSplitAuth() {
  const { isSignedIn } = useAuth();
  if (!isSignedIn) {
    return (
      <>
        <SignInButton mode="modal">
          <button
            type="button"
            className="inline-flex items-center border-l brass-hairline px-6 text-[11px] font-bold uppercase tracking-[0.18em] text-ivory hover:bg-white/5 transition-colors cursor-pointer"
          >
            Login
          </button>
        </SignInButton>
        <Link
          href="/sign-up"
          className="inline-flex items-center gap-1.5 bg-lac px-6 text-[11px] font-bold uppercase tracking-[0.18em] text-ivory hover:bg-lac-bright transition-colors"
        >
          Get Started <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </>
    );
  }
  return (
    <>
      <Link
        href="/my-matches"
        className="inline-flex items-center border-l brass-hairline px-5 text-[11px] font-bold uppercase tracking-[0.18em] text-teal-bright hover:bg-white/5 transition-colors"
      >
        My Matches
      </Link>
      <div className="inline-flex items-center border-l brass-hairline px-4">
        <UserButton />
      </div>
    </>
  );
}

function ClerkMobileAuth() {
  const { isSignedIn } = useAuth();
  return (
    <div className="mt-3 flex items-center justify-between gap-2 border-t brass-hairline pt-3">
      {!isSignedIn ? (
        <>
          <SignInButton mode="modal">
            <button
              type="button"
              className="flex-1 border brass-hairline py-2.5 text-[11px] font-bold uppercase tracking-[0.16em] text-ivory cursor-pointer"
            >
              Login
            </button>
          </SignInButton>
          <Link
            href="/sign-up"
            className="flex-1 bg-lac py-2.5 text-center text-[11px] font-bold uppercase tracking-[0.16em] text-ivory"
          >
            Get Started
          </Link>
        </>
      ) : (
        <div className="flex w-full items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ivory-muted">
            Signed In
          </span>
          <UserButton />
        </div>
      )}
    </div>
  );
}
