"use client";

import * as m from "motion/react-m";
import type { ReactNode } from "react";

const once = { once: true, amount: 0.4 } as const;

/** A section title. Each line rises out of its own edge the first time it is seen. */
export function Title({ lines, id, className = "" }: { lines: string[]; id?: string; className?: string }) {
  return (
    <m.h2 id={id} data-reveal className={`text-title ${className}`} initial="hidden" whileInView="shown" viewport={once} transition={{ staggerChildren: 0.09 }}>
      {lines.map((line, i) => (
        <span key={line} className="-mx-[0.05em] -mb-[0.16em] block overflow-hidden px-[0.05em] pb-[0.16em]">
          <m.span className="block" variants={{ hidden: { y: "108%" }, shown: { y: 0, transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] } } }}>
            {line}
            {i < lines.length - 1 && " "}
          </m.span>
        </span>
      ))}
    </m.h2>
  );
}

export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <m.div data-reveal className={className} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={once} transition={{ duration: 0.8, delay }}>
      {children}
    </m.div>
  );
}
