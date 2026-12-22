"use client";

import { useEffect } from "react";

/**
 * Ensures opening or refreshing the Home page always starts cleanly at the top Hero screen.
 */
export function HomeScrollReset() {
  useEffect(() => {
    try {
      if ("scrollRestoration" in window.history) {
        window.history.scrollRestoration = "manual";
      }
      if (!window.location.hash) {
        window.scrollTo({ top: 0, behavior: "instant" });
      }
    } catch {
      // ignore
    }
  }, []);

  return null;
}
