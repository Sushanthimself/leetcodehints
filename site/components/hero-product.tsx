"use client";

import * as m from "motion/react-m";
import { useSpring } from "motion/react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { TWO_SUM } from "@/lib/content";
import { Code } from "./code";
import { HintCard } from "./hint-card";

const REST = { x: 4, y: -11 };
const spring = { stiffness: 90, damping: 20 };

/** The working card in front of the code it checks. It turns to face you when you use it. */
export function HeroProduct() {
  const [found, setFound] = useState(false);
  const scene = useRef<HTMLDivElement>(null);
  const rotateX = useSpring(0, spring);
  const rotateY = useSpring(0, spring);

  useEffect(() => {
    const able = matchMedia("(min-width: 1024px) and (prefers-reduced-motion: no-preference)");
    const turn = (x: number, y: number) => {
      rotateX.set(able.matches ? x : 0);
      rotateY.set(able.matches ? y : 0);
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || scrollY > innerHeight) return;
      if (scene.current?.contains(event.target as Node)) return turn(0, 0);
      turn(REST.x - (event.clientY / innerHeight - 0.5) * 5, REST.y + (event.clientX / innerWidth - 0.5) * 9);
    };
    const settle = () => turn(REST.x, REST.y);
    settle();
    able.addEventListener("change", settle);
    addEventListener("pointermove", move, { passive: true });
    return () => {
      able.removeEventListener("change", settle);
      removeEventListener("pointermove", move);
    };
  }, [rotateX, rotateY]);

  return (
    <div className="arrive [perspective:1600px]" style={{ "--at": "420ms" } as CSSProperties}>
      <m.div ref={scene} style={{ rotateX, rotateY }} onFocus={() => (rotateX.set(0), rotateY.set(0))} className="relative mx-auto w-full max-w-[620px] [transform-style:preserve-3d] lg:h-[560px]">
        <div data-marked={found} className="edge absolute left-0 top-0 hidden w-[430px] overflow-hidden rounded-xl [transform:translateZ(-60px)] lg:block" aria-hidden="true">
          <p className="border-b border-line px-5 py-3 text-[13px] text-soft">Your code</p>
          <Code lines={TWO_SUM.code} mark={TWO_SUM.line} className="px-5 pb-24 pt-4" />
        </div>
        <p className="mb-4 text-center text-[15px] text-soft lg:absolute lg:left-1 lg:top-[372px] lg:mb-0 lg:text-left"><span className="lg:block">This card works.</span> Try its buttons.</p>
        <div className="lg:absolute lg:bottom-0 lg:right-0 lg:w-[372px] lg:[transform:translateZ(40px)]">
          <HintCard lesson={TWO_SUM} onCheck={setFound} className="h-[500px]" />
        </div>
      </m.div>
    </div>
  );
}
