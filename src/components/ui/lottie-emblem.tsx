"use client";

import { useEffect, useRef } from "react";
import lottie from "lottie-web";

/** Procedural minimal brass & lac-red emblem animation via lottie-web. */
const EMBLEM_LOTTIE = {
  v: "5.7.4",
  fr: 30,
  ip: 0,
  op: 90,
  w: 64,
  h: 64,
  nm: "charminar-beacon",
  ddd: 0,
  assets: [],
  layers: [
    {
      ddd: 0,
      ind: 1,
      ty: 4,
      nm: "diamond",
      sr: 1,
      ks: {
        o: { a: 0, k: 100 },
        r: {
          a: 1,
          k: [
            { t: 0, s: [0], e: [90] },
            { t: 45, s: [90], e: [180] },
            { t: 90, s: [180] },
          ],
        },
        p: { a: 0, k: [32, 32, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: {
          a: 1,
          k: [
            { t: 0, s: [90, 90, 100], e: [108, 108, 100] },
            { t: 45, s: [108, 108, 100], e: [90, 90, 100] },
            { t: 90, s: [90, 90, 100] },
          ],
        },
      },
      shapes: [
        {
          ty: "rc",
          d: 1,
          s: { a: 0, k: [28, 28] },
          p: { a: 0, k: [0, 0] },
          r: { a: 0, k: 0 },
          nm: "Rect",
        },
        {
          ty: "st",
          c: { a: 0, k: [0.773, 0.608, 0.271, 1] },
          o: { a: 0, k: 100 },
          w: { a: 0, k: 2.5 },
          nm: "Stroke",
        },
      ],
      ip: 0,
      op: 90,
      st: 0,
    },
    {
      ddd: 0,
      ind: 2,
      ty: 4,
      nm: "core",
      sr: 1,
      ks: {
        o: {
          a: 1,
          k: [
            { t: 0, s: [70], e: [100] },
            { t: 45, s: [100], e: [70] },
            { t: 90, s: [70] },
          ],
        },
        r: { a: 0, k: 45 },
        p: { a: 0, k: [32, 32, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
      },
      shapes: [
        {
          ty: "rc",
          d: 1,
          s: { a: 0, k: [12, 12] },
          p: { a: 0, k: [0, 0] },
          r: { a: 0, k: 0 },
          nm: "CoreRect",
        },
        {
          ty: "fl",
          c: { a: 0, k: [0.843, 0.149, 0.239, 1] },
          o: { a: 0, k: 100 },
          nm: "Fill",
        },
      ],
      ip: 0,
      op: 90,
      st: 0,
    },
  ],
};

export function LottieEmblem({ size = 40 }: { size?: number }) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const anim = lottie.loadAnimation({
      container: ref.current,
      renderer: "svg",
      loop: !prefersReduced,
      autoplay: !prefersReduced,
      animationData: EMBLEM_LOTTIE,
    });
    return () => anim.destroy();
  }, []);

  return <div ref={ref} style={{ width: size, height: size }} aria-hidden="true" />;
}
