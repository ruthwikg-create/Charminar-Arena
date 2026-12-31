import type { CSSProperties, ReactNode } from "react";
import { useInView } from "../hooks/useInView";

export type RevealVariant = "rise" | "clip" | "left" | "right" | "scale";

export function RevealSection({
  children,
  reducedMotion,
  variant = "rise",
  delay = 0,
}: {
  children: ReactNode;
  reducedMotion: boolean;
  variant?: RevealVariant;
  delay?: number;
}) {
  const { ref, inView } = useInView<HTMLDivElement>({
    threshold: 0,
    rootMargin: "180px 0px -10px 0px",
    once: true,
  });

  if (reducedMotion) return <>{children}</>;

  return (
    <div
      ref={ref}
      style={{ "--reveal-delay": `${delay}ms` } as CSSProperties}
      className={`es-reveal es-reveal--${variant} ${inView ? "is-revealed" : ""}`}
    >
      {children}
    </div>
  );
}
