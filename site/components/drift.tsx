"use client";

import * as m from "motion/react-m";
import { useMotionValue, useSpring } from "motion/react";
import { useEffect, type ReactNode } from "react";

/** Moves a layer of the skyline a little with the mouse. Nearer layers move further. */
export function Drift({ depth, children }: { depth: number; children: ReactNode }) {
  const x = useSpring(useMotionValue(0), { stiffness: 40, damping: 18 });

  useEffect(() => {
    const able = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    const move = (event: PointerEvent) => able.matches && x.set((0.5 - event.clientX / innerWidth) * depth);
    addEventListener("pointermove", move, { passive: true });
    return () => removeEventListener("pointermove", move);
  }, [depth, x]);

  return <m.g style={{ x }}>{children}</m.g>;
}
