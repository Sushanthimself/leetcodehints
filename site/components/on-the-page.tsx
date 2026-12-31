"use client";

import { AnimatePresence, useMotionValue, useSpring, useTransform } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useRef, useState } from "react";
import { SUBARRAY_SUM } from "@/lib/content";
import { useScene } from "@/lib/scene";
import { Code } from "./code";
import { HintCard } from "./hint-card";
import { Reveal, Title } from "./reveal";

const FACTS = [
  ["Run and Submit stay clear", "The card never sits over LeetCode’s own buttons."],
  ["Drag it, or shrink it", "It stays where you leave it. Escape turns it back into a button."],
  ["It keeps your place", "Switch tabs or refresh, and the hints you opened are still open."],
];

/** The card on a problem page: the page tips up as you scroll, and the card opens over it. */
export function OnThePage() {
  const root = useRef<HTMLElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [touched, setTouched] = useState(false);
  const dragX = useMotionValue(0);
  const dragY = useMotionValue(0);

  const pointerX = useSpring(useMotionValue(0), { stiffness: 60, damping: 18 });
  const pointerY = useSpring(useMotionValue(0), { stiffness: 60, damping: 18 });
  const cardX = useTransform(pointerX, (v) => v * -16);
  const cardY = useTransform(pointerY, (v) => v * -10);

  // Without motion nothing opens it later, so it starts open. So does the stacked layout,
  // where opening it would push the page down while someone is scrolling.
  useEffect(() => {
    if (!document.documentElement.classList.contains("motion") || !matchMedia("(min-width: 1024px)").matches) setOpen(true);
  }, []);

  useScene(root, ({ gsap, wide }) => {
    if (!wide) return;
    gsap.from("[data-page]", { rotateX: 34, y: 120, scale: 0.86, transformOrigin: "50% 100%", ease: "none", scrollTrigger: { trigger: page.current, start: "top 95%", end: "top 22%", scrub: 0.6 } });
    gsap.from("[data-panel]", { z: (i: number) => 60 + i * 70, y: (i: number) => -30 - i * 34, ease: "none", scrollTrigger: { trigger: page.current, start: "top 95%", end: "top 22%", scrub: 0.6 } });
    gsap.to({}, { scrollTrigger: { trigger: page.current, start: "top 26%", once: true, onEnter: () => setOpen(true) } });
  });

  function look(event: React.PointerEvent) {
    if (event.pointerType !== "mouse" || !document.documentElement.classList.contains("motion")) return;
    const box = event.currentTarget.getBoundingClientRect();
    pointerX.set((event.clientX - box.left) / box.width - 0.5);
    pointerY.set((event.clientY - box.top) / box.height - 0.5);
  }

  /** Moves the card with the pointer. Its limits are measured now, so scrolling beforehand cannot throw them off. */
  function drag(event: React.PointerEvent) {
    const handle = event.currentTarget as HTMLElement;
    const card = handle.parentElement?.getBoundingClientRect();
    const area = page.current?.getBoundingClientRect();
    if (!card || !area || event.button !== 0 || !matchMedia("(min-width: 1024px)").matches) return;
    const from = { x: dragX.get() - event.clientX, y: dragY.get() - event.clientY };
    const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
    const left = dragX.get() + area.left - card.left;
    const top = dragY.get() + area.top - card.top;
    const move = ({ clientX, clientY }: PointerEvent) => {
      dragX.set(clamp(from.x + clientX, left, left + area.width - card.width));
      dragY.set(clamp(from.y + clientY, top, top + area.height - card.height));
    };
    const drop = new AbortController();
    const end = () => drop.abort();
    handle.setPointerCapture(event.pointerId);
    handle.addEventListener("pointermove", move, { signal: drop.signal });
    handle.addEventListener("pointerup", end, { signal: drop.signal });
    handle.addEventListener("pointercancel", end, { signal: drop.signal });
  }

  const set = (value: boolean) => {
    setOpen(value);
    setTouched(true);
  };

  return (
    <section ref={root} aria-labelledby="page-title" className="shell py-section">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-end">
        <Title id="page-title" lines={["It sits on the problem", "you already have open"]} />
        <Reveal delay={0.1}>
          <p className="max-w-[30rem] text-lead text-soft lg:justify-self-end">No new tab, no copying the question into a chat. It reads the problem from the page and waits in the corner until you want it.</p>
        </Reveal>
      </div>

      <div ref={page} onPointerMove={look} onPointerLeave={() => (pointerX.set(0), pointerY.set(0))} className="relative mt-16 [perspective:1800px] lg:mt-24">
        <div data-page className="edge relative overflow-hidden rounded-2xl [transform-style:preserve-3d] lg:h-[clamp(570px,calc(100svh-130px),700px)]" aria-hidden="true">
          <div className="flex h-13 items-center justify-between border-b border-line px-4 text-[13px] text-soft lg:px-5">
            <span className="w-24">Problems</span>
            <span className="flex gap-1.5">
              <span className="rounded-md bg-raised px-3.5 py-1.5 text-fg">Run</span>
              <span className="rounded-md bg-raised px-3.5 py-1.5 text-good">Submit</span>
            </span>
            <span className="w-24 text-right">24:10</span>
          </div>
          <div className="grid gap-2 p-2 lg:h-[calc(100%-52px)] lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:grid-rows-[minmax(0,1fr)_190px]">
            <div data-panel className="rounded-lg border border-line bg-ground p-5 lg:row-span-2 lg:p-7">
              <p className="text-heading">{SUBARRAY_SUM.title}</p>
              <p className="mt-2 text-[13px] text-mistake">{SUBARRAY_SUM.difficulty}</p>
              <p className="mt-5 text-soft">{SUBARRAY_SUM.statement}</p>
              <div className="code mt-6 hidden rounded-lg border border-line p-4 sm:block">
                <span className="row">nums = [1, 2, 3], k = 3</span>
                <span className="row word">2</span>
              </div>
            </div>
            <div data-panel className="overflow-hidden rounded-lg border border-line bg-ground p-4 lg:p-6">
              <Code lines={SUBARRAY_SUM.code} numbered className="max-sm:text-[11px] max-sm:[mask-image:linear-gradient(to_right,#000_82%,transparent)]" />
            </div>
            <div data-panel className="hidden rounded-lg border border-line bg-ground p-5 text-[13px] text-soft lg:block">
              <p>Test case</p>
              <p className="code mt-4">nums = [1, 2, 3]</p>
              <p className="code">k = 3</p>
            </div>
          </div>
        </div>

        <m.div style={{ x: cardX, y: cardY }} className="pointer-events-none relative mt-3 lg:absolute lg:inset-0 lg:mt-0">
          <AnimatePresence initial={false} mode="wait">
            {open ? (
              <m.div
                key="card"
                style={{ x: dragX, y: dragY }}
                onKeyDown={(event) => event.key === "Escape" && set(false)}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.12 } }}
                transition={{ duration: 0.34 }}
                className="pointer-events-auto origin-bottom-right lg:absolute lg:bottom-6 lg:right-6 lg:w-[360px]"
              >
                <HintCard lesson={SUBARRAY_SUM} onMinimise={() => set(false)} onDragStart={drag} className="h-[480px]" />
              </m.div>
            ) : (
              <m.button
                key="pill"
                type="button"
                autoFocus={touched}
                onClick={() => set(true)}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.08 } }}
                transition={{ duration: 0.18 }}
                className="edge pointer-events-auto ml-auto block min-h-11 rounded-full px-5 text-[14px] font-semibold hover:bg-raised lg:absolute lg:bottom-6 lg:right-6"
              >
                {touched ? "Hints 1/5" : "Hints"}
              </m.button>
            )}
          </AnimatePresence>
        </m.div>
      </div>

      <dl className="mt-14 grid gap-x-10 gap-y-8 md:grid-cols-3 lg:mt-20">
        {FACTS.map(([name, text], i) => (
          <Reveal key={name} delay={i * 0.07}>
            <dt className="text-heading">{name}</dt>
            <dd className="mt-2 max-w-[24rem] text-soft">{text}</dd>
          </Reveal>
        ))}
      </dl>
    </section>
  );
}
