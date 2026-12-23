"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

export const SITE_SYNC_CHANNEL = "charminar-live-sync";
export const SITE_SYNC_STORAGE_KEY = "charminar:live-sync-ts";

/**
 * Notifies all open tabs immediately after an admin mutation saves permanently.
 */
export function broadcastSiteUpdate(): void {
  if (typeof window === "undefined") return;
  const ts = String(Date.now());
  try {
    window.localStorage.setItem(SITE_SYNC_STORAGE_KEY, ts);
  } catch {
    // ignore storage quota / privacy mode errors
  }
  try {
    if ("BroadcastChannel" in window) {
      const ch = new BroadcastChannel(SITE_SYNC_CHANNEL);
      ch.postMessage({ type: "site-updated", ts });
      ch.close();
    }
  } catch {
    // ignore unsupported BroadcastChannel
  }
}

/**
 * Real-time sync listener:
 * - Instant (<50ms) across open tabs on the same browser via BroadcastChannel + localStorage.
 * - Cross-device / cross-browser real-time updates via gentle 15s /api/site-version polling while visible.
 * Skips auto-refresh on /admin so in-progress form edits are never interrupted.
 */
export function LiveRefreshListener() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (pathname.startsWith("/admin")) return;

    let lastTs = "";
    let lastVersion = "";
    try {
      lastTs = window.localStorage.getItem(SITE_SYNC_STORAGE_KEY) ?? "";
    } catch {
      // ignore
    }

    const triggerRefresh = (nextTs?: string) => {
      if (nextTs && nextTs === lastTs) return;
      if (nextTs) lastTs = nextTs;
      router.refresh();
    };

    const checkServerVersion = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/site-version", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as { v?: string };
        const nextV = typeof json.v === "string" ? json.v : "";
        if (!nextV) return;
        if (!lastVersion) {
          lastVersion = nextV;
        } else if (nextV !== lastVersion) {
          lastVersion = nextV;
          router.refresh();
        }
      } catch {
        // ignore transient network errors
      }
    };

    let ch: BroadcastChannel | null = null;
    try {
      if ("BroadcastChannel" in window) {
        ch = new BroadcastChannel(SITE_SYNC_CHANNEL);
        ch.onmessage = (ev: MessageEvent<{ type?: string; ts?: string }>) => {
          if (ev.data?.type === "site-updated") {
            triggerRefresh(ev.data.ts);
          }
        };
      }
    } catch {
      ch = null;
    }

    const onStorage = (ev: StorageEvent) => {
      if (ev.key === SITE_SYNC_STORAGE_KEY && ev.newValue) {
        triggerRefresh(ev.newValue);
      }
    };

    const onVisibility = () => {
      if (document.visibilityState !== "visible") return;
      try {
        const cur = window.localStorage.getItem(SITE_SYNC_STORAGE_KEY) ?? "";
        if (cur && cur !== lastTs) {
          triggerRefresh(cur);
          return;
        }
      } catch {
        // ignore
      }
      void checkServerVersion();
    };

    void checkServerVersion();
    const poll = window.setInterval(() => void checkServerVersion(), 15_000);
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearInterval(poll);
      ch?.close();
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [pathname, router]);

  return null;
}
