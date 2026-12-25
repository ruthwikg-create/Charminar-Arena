"use client";

import { useRef, type ReactNode } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

/** Unified full-width page title banner matching the portal layout structure in Charminar Arena tokens. */
export function PageBanner({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const items = ref.current?.querySelectorAll(".pb-reveal");
      if (!items?.length) return;
      gsap.fromTo(
        items,
        { opacity: 0.4, y: 10 },
        { opacity: 1, y: 0, duration: 0.36, stagger: 0.04, ease: "power2.out", overwrite: "auto" },
      );
    },
    { scope: ref },
  );

  return (
    <div ref={ref} className="arena-banner-pattern border-b-2 border-b-crimson text-fg-on-banner">
      <div className="arena-container flex flex-col gap-4 py-10 sm:py-12 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5 max-w-3xl">
          <div className="pb-reveal inline-flex items-center gap-2 text-[11px] font-condensed font-extrabold uppercase tracking-[0.22em] text-fg-on-banner">
            <span className="h-[2px] w-6 bg-fg-on-banner" />
            <span>{eyebrow}</span>
          </div>
          <h1 className="pb-reveal font-condensed font-extrabold uppercase text-4xl sm:text-5xl lg:text-6xl leading-[0.94] tracking-tight text-fg-on-banner">
            {title}
          </h1>
          {description ? (
            <p className="pb-reveal text-sm sm:text-base font-medium text-fg-on-banner/85 max-w-2xl">
              {description}
            </p>
          ) : null}
        </div>
        {action ? <div className="pb-reveal shrink-0">{action}</div> : null}
      </div>
    </div>
  );
}
