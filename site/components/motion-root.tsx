"use client";

import { LazyMotion, MotionConfig } from "motion/react";
import { useEffect } from "react";

const features = () => import("./motion-features").then((module) => module.default);

/** Loads Motion after the page is readable, and follows the reduced motion setting if it changes. */
export function MotionRoot({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => document.documentElement.classList.toggle("motion", !calm.matches);
    apply();
    calm.addEventListener("change", apply);
    return () => calm.removeEventListener("change", apply);
  }, []);

  return (
    <LazyMotion features={features} strict>
      <MotionConfig reducedMotion="user" transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}
