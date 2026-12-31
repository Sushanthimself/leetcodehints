"use client";

import * as m from "motion/react-m";
import { useMotionValue, useSpring } from "motion/react";
import type { PointerEvent } from "react";
import { INSTALL } from "@/lib/links";

const PULL = 0.22;
const spring = { stiffness: 260, damping: 22, mass: 0.6 };

/** The one main action. With a mouse, it leans slightly toward the pointer. */
export function InstallButton({ magnetic = false, className = "" }: { magnetic?: boolean; className?: string }) {
  const x = useSpring(useMotionValue(0), spring);
  const y = useSpring(useMotionValue(0), spring);

  function lean(event: PointerEvent<HTMLElement>) {
    if (!magnetic || event.pointerType !== "mouse" || !document.documentElement.classList.contains("motion")) return;
    const box = event.currentTarget.getBoundingClientRect();
    x.set((event.clientX - box.left - box.width / 2) * PULL);
    y.set((event.clientY - box.top - box.height / 2) * PULL);
  }
  function rest() {
    x.set(0);
    y.set(0);
  }

  return (
    <span className={`inline-block ${magnetic ? "-m-3 p-3" : ""}`} onPointerMove={lean} onPointerLeave={rest}>
      <m.a
        href={INSTALL}
        style={{ x, y }}
        whileTap={{ scale: 0.97 }}
        transition={{ duration: 0.12 }}
        className={`inline-flex items-center justify-center rounded-full bg-fg font-medium text-ground transition-colors duration-150 hover:bg-memory-soft ${className}`}
      >
        Install for Chrome
      </m.a>
    </span>
  );
}
