"use client";

import React, { useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Subtle pointer-reactive tilt card with thin brass border and diagonal chamfer corners. */
export function TiltCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<React.CSSProperties>({});

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setStyle({
      transform: `perspective(900px) rotateY(${x * 6}deg) rotateX(${-y * 6}deg) translateZ(0)`,
    });
  };

  const onLeave = () => {
    setStyle({ transform: "perspective(900px) rotateY(0deg) rotateX(0deg)" });
  };

  return (
    <div
      ref={ref}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      style={style}
      className={cn(
        "chamfer border brass-hairline bg-night-elevated/88 transition-transform duration-200 ease-out hover:border-brass/80",
        className,
      )}
    >
      {children}
    </div>
  );
}
