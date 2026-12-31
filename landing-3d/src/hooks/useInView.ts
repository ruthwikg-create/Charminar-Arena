import { useEffect, useRef, useState } from "react";

interface UseInViewOptions {
  threshold?: number;
  rootMargin?: string;
  once?: boolean;
}

/**
 * Bulletproof IntersectionObserver + scroll-past geometry hook for section
 * reveals. Guarantees skipped or fast-scrolled sections above the viewport
 * never remain stuck hidden.
 */
export function useInView<T extends HTMLElement = HTMLElement>({
  threshold = 0,
  rootMargin = "180px 0px -10px 0px",
  once = true,
}: UseInViewOptions = {}) {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }

    let done = false;
    let rafId = 0;

    const reveal = () => {
      if (done && once) return;
      done = true;
      setInView(true);
      if (once) {
        observer.disconnect();
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", onScroll);
      }
    };

    // If element is inside or already scrolled past above the viewport, reveal immediately
    const checkPast = () => {
      rafId = 0;
      const rect = el.getBoundingClientRect();
      if (rect.top <= window.innerHeight + 160) {
        reveal();
      }
    };

    const onScroll = () => {
      if (!rafId && (!done || !once)) {
        rafId = window.requestAnimationFrame(checkPast);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top < 0) {
            reveal();
          } else if (!once) {
            setInView(false);
          }
        }
      },
      { threshold, rootMargin },
    );

    observer.observe(el);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    checkPast();

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [threshold, rootMargin, once]);

  return { ref, inView };
}
