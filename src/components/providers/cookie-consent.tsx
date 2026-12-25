"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Cookie, X } from "lucide-react";

export interface CookiePreferences {
  essential: true;
  mediaEmbeds: boolean;
  analytics: boolean;
}

const STORAGE_KEY = "charminar-cookie-consent-v1";
const OPEN_EVENT = "charminar:open-cookie-settings";

export function openCookieSettingsModal() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OPEN_EVENT));
  }
}

export function readCookiePreferences(): CookiePreferences | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CookiePreferences>;
    return {
      essential: true,
      mediaEmbeds: Boolean(parsed.mediaEmbeds),
      analytics: Boolean(parsed.analytics),
    };
  } catch {
    return null;
  }
}

export function CookieConsentManager({
  copy,
}: {
  copy?: {
    text: string;
    policyLabel: string;
    acceptLabel: string;
    necessaryLabel: string;
    customiseLabel: string;
  };
}) {
  const [bannerOpen, setBannerOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [mediaEmbeds, setMediaEmbeds] = useState(true);
  const [analytics, setAnalytics] = useState(false);

  useEffect(() => {
    const saved = readCookiePreferences();
    if (!saved) {
      const t = setTimeout(() => setBannerOpen(true), 400);
      return () => clearTimeout(t);
    }
    const onSync = () => {
      setMediaEmbeds(saved.mediaEmbeds);
      setAnalytics(saved.analytics);
    };
    const t = setTimeout(onSync, 0);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const open = () => {
      const saved = readCookiePreferences();
      if (saved) {
        setMediaEmbeds(saved.mediaEmbeds);
        setAnalytics(saved.analytics);
      }
      setModalOpen(true);
      setBannerOpen(false);
    };
    window.addEventListener(OPEN_EVENT, open);
    return () => window.removeEventListener(OPEN_EVENT, open);
  }, []);

  const persist = (prefs: CookiePreferences) => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    window.dispatchEvent(new CustomEvent("charminar:cookies-updated", { detail: prefs }));
    setBannerOpen(false);
    setModalOpen(false);
  };

  return (
    <>
      {bannerOpen ? (
        <div
          role="region"
          aria-label="Cookie consent"
          className="fixed bottom-0 inset-x-0 z-50 bg-[#0c0c10] border-t border-white/20 p-4 md:px-10 text-white"
        >
          <div className="max-w-4xl mx-auto grid gap-3">
            <p className="text-xs text-zinc-300">
              {copy?.text ??
                "We use necessary storage to run the site. Optional categories are off unless you allow them. See the"}{" "}
              <Link href="/cookies" className="text-red-500 underline">
                {copy?.policyLabel ?? "Cookie Policy"}
              </Link>
              .
            </p>
            <div className="flex flex-wrap gap-3 items-center">
              <button
                type="button"
                onClick={() => persist({ essential: true, mediaEmbeds: true, analytics: false })}
                className="bg-[#d4121a] hover:bg-red-500 text-white font-display font-medium uppercase text-xs px-5 h-10 inline-flex items-center rounded-sm transition-colors cursor-pointer"
              >
                {copy?.acceptLabel ?? "Accept All"}
              </button>
              <button
                type="button"
                onClick={() => persist({ essential: true, mediaEmbeds: false, analytics: false })}
                className="border border-white/30 hover:border-white hover:bg-white/10 text-white font-display font-medium uppercase text-xs px-5 h-10 inline-flex items-center rounded-sm transition-colors cursor-pointer"
              >
                {copy?.necessaryLabel ?? "Necessary Only"}
              </button>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="text-xs text-zinc-400 hover:text-white cursor-pointer"
              >
                {copy?.customiseLabel ?? "Customise"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {modalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Cookie settings"
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-ad/80 p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="relative w-full max-w-md rounded-[4px] border border-line border-t-4 border-t-crimson bg-surface-card p-6 space-y-5 text-fg shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              aria-label="Close cookie settings"
              className="absolute top-4 right-4 rounded-[3px] border border-line p-1.5 text-fg hover:border-crimson hover:text-crimson-text cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="flex items-start gap-2.5">
              <Cookie className="h-5 w-5 shrink-0 text-crimson-text mt-1" />
              <div>
                <div className="text-[10px] font-condensed font-bold uppercase tracking-[0.2em] text-crimson-text">
                  Privacy Preferences
                </div>
                <h2 className="font-condensed font-extrabold uppercase text-2xl text-fg mt-0.5">
                  Cookie Settings
                </h2>
              </div>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex items-start justify-between gap-3 rounded-[3px] border border-line bg-surface p-3.5">
                <div>
                  <div className="font-bold text-fg">Essential Security Cookies</div>
                  <p className="text-xs text-fg-muted">
                    Required for Clerk sign-in and CSRF protection. Always enabled.
                  </p>
                </div>
                <span className="rounded-[2px] bg-surface-stage px-2 py-0.5 text-[10px] font-condensed font-bold uppercase tracking-wider text-fg-on-stage shrink-0">
                  Always On
                </span>
              </div>

              <label className="flex items-start justify-between gap-3 rounded-[3px] border border-line bg-surface-card p-3.5 cursor-pointer hover:border-crimson">
                <div>
                  <div className="font-bold text-fg">YouTube Media Embeds</div>
                  <p className="text-xs text-fg-muted">
                    Allow privacy-enhanced youtube-nocookie.com video players in Media.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={mediaEmbeds}
                  onChange={(e) => setMediaEmbeds(e.target.checked)}
                  className="mt-1 accent-[#d91e24]"
                />
              </label>

              <label className="flex items-start justify-between gap-3 rounded-[3px] border border-line bg-surface-card p-3.5 cursor-pointer hover:border-crimson">
                <div>
                  <div className="font-bold text-fg">Optional Analytics</div>
                  <p className="text-xs text-fg-muted">
                    Currently no third-party tracking scripts are installed.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={analytics}
                  onChange={(e) => setAnalytics(e.target.checked)}
                  className="mt-1 accent-[#d91e24]"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => persist({ essential: true, mediaEmbeds: false, analytics: false })}
                className="rounded-[3px] border border-line-strong bg-surface-card px-4 py-2 text-[11px] font-condensed font-bold uppercase tracking-wider text-fg hover:bg-surface-elevated cursor-pointer"
              >
                Save Minimal
              </button>
              <button
                type="button"
                onClick={() => persist({ essential: true, mediaEmbeds, analytics })}
                className="rounded-[3px] bg-crimson px-5 py-2 text-[11px] font-condensed font-bold uppercase tracking-wider text-crimson-ink hover:bg-crimson-hover cursor-pointer"
              >
                Save Preferences
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
