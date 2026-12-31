"use client";

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { HISTORY, MISTAKE_TYPES, SUBARRAY_SUM, TWO_SUM } from "@/lib/content";
import { useScene } from "@/lib/scene";
import { Code } from "./code";
import { Title } from "./reveal";

const LAYERS = [
  { name: "Your code", text: "Nothing in your editor is read until you press Check my code. It is reviewed, then dropped." },
  { name: "One nudge", text: "You get the line, or an input to try. You never get the fix." },
  { name: "One of 16 mistakes", text: "Every problem uses the same list, so a slip in an array and a slip in a tree can count as the same habit." },
  { name: "Your history", text: "Two of your last ten checked problems is enough to call it a pattern. The list stays on your device." },
  { name: "The warning", text: "The next problem with that trap opens with a reminder, before you have written a line." },
];
const LAST = LAYERS.length - 1;

/** Where every layer sits while one of them is being explained: those above it lift clear. */
const GAP = 78;
const LIFT = 96;
const height = (layer: number, active: number) => layer * GAP + (layer > active ? LIFT : 0);
const OVERVIEW = 2; // Time spent opening up and showing the whole stack.
const STEP = 1.15; // Time spent on each layer.

export function Exploded() {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(-1);

  useScene(root, ({ gsap, ScrollTrigger }) => {
    const stage = root.current!.querySelector<HTMLElement>("[data-stage]")!;
    // Scaled in all three directions, so the stack keeps its shape at every size.
    const fit = () => stage.style.setProperty("--fit", String(Math.min(1.24, stage.clientHeight / 640, stage.clientWidth / 520)));
    fit();
    ScrollTrigger.addEventListener("refreshInit", fit);
    const plates = gsap.utils.toArray<HTMLElement>(".plate", root.current);
    const shades = gsap.utils.toArray<HTMLElement>(".shade", root.current);
    // Layers above the one in focus fade away. Layers below it darken but stay solid, so no text shows through.
    const spread = (z: (i: number) => number, focus: number | null, duration: number, at: number) =>
      plates.forEach((plate, i) => {
        timeline.to(plate, { z: z(i), duration }, at);
        timeline.to(plate, { opacity: focus !== null && i > focus ? 0 : 1, duration: duration / 2 }, at);
        timeline.to(shades[i], { opacity: focus !== null && i < focus ? 0.62 : 0, duration }, at);
      });

    gsap.set(".needle", { scaleY: 0 });
    gsap.set(".pin", { opacity: 0 });
    const timeline = gsap.timeline({
      defaults: { ease: "power2.inOut" },
      onUpdate: () => {
        const at = timeline.time() - OVERVIEW;
        setActive(at < 0 ? -1 : Math.min(LAST, Math.floor(at / STEP)));
      },
      scrollTrigger: { trigger: root.current, start: "top top", end: "bottom bottom", scrub: 0.5, invalidateOnRefresh: true },
    });

    // Lie back, turn, and come apart, with every layer in view.
    const rise = (layers: number) => 24 + layers * 28; // Keeps what is showing in the middle of the stage.
    timeline.to(".assembly", { rotateX: 52, y: rise(LAST), duration: 1.1 }, 0);
    timeline.to(".turn", { rotateZ: -30, duration: 1.1 }, 0);
    timeline.to(".pin", { opacity: 1, duration: 0.4 }, 0.6);
    spread((i) => i * GAP, null, 1, 0.1);

    // Follow the mistake upwards, one layer at a time.
    for (let now = 0; now <= LAST; now++) {
      const at = OVERVIEW + now * STEP - 0.3; // Halfway through the move, the caption changes.
      timeline.to(".assembly", { y: rise(now), duration: 0.6 }, at);
      spread((i) => height(i, now), now, 0.5, at);
      timeline.to(".needle", { scaleY: now / LAST, duration: 0.5 }, at);
    }

    // Come back together as one card, facing you.
    const close = OVERVIEW + (LAST + 1) * STEP;
    spread((i) => i * GAP, null, 0.4, close - 0.2);
    timeline.to(".needle", { opacity: 0, duration: 0.3 }, close + 0.3);
    timeline.to(".pin", { opacity: 0, duration: 0.3 }, close + 0.3);
    timeline.to(plates, { z: (i: number) => i * 0.5, duration: 1 }, close + 0.4);
    timeline.to(".turn", { rotateZ: 0, duration: 1 }, close + 0.4);
    timeline.to(".assembly", { rotateX: 0, y: 0, duration: 1 }, close + 0.4);
    timeline.to({}, { duration: 0.35 });
    return () => {
      ScrollTrigger.removeEventListener("refreshInit", fit);
      stage.style.removeProperty("--fit");
      setActive(-1);
    };
  });

  return (
    <section ref={root} id="inside" aria-labelledby="inside-title" className="relative moving:h-[680vh]">
      <div className="moving:sticky moving:top-0 moving:h-svh moving:overflow-hidden">
        <div className="shell grid h-full gap-x-8 max-lg:moving:grid-rows-[auto_minmax(0,1fr)_auto] max-lg:moving:pb-6 max-lg:moving:pt-24 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1.1fr)] lg:pt-bar">
          <div className="lg:self-center lg:row-start-1">
            <Title id="inside-title" lines={["Follow one mistake", "through the card"]} />
            <Layers active={active} className="mt-10 max-lg:hidden lg:moving:min-h-[25rem]" />
          </div>
          <div data-stage className="relative min-h-[420px] [perspective:2200px] max-lg:moving:min-h-0 [html:not(.motion)_&]:min-h-[540px] sm:[html:not(.motion)_&]:min-h-[860px]" aria-hidden="true">
            <div className="fit"><div className="assembly"><div className="turn">
              <Plate i={0}><CodePlate /></Plate>
              <Plate i={1}><NudgePlate /></Plate>
              <Plate i={2}><TypesPlate /></Plate>
              <Plate i={3}><HistoryPlate /></Plate>
              <Plate i={4}><WarningPlate /></Plate>
              <div className="needle" />
            </div></div></div>
          </div>
          <Layers active={active} single className="moving:min-h-[9.25rem] lg:hidden" />
        </div>
      </div>
    </section>
  );
}

/** The captions. While scrolling, only the layer in focus is open. Without motion, all of them are. */
function Layers({ active, single = false, className }: { active: number; single?: boolean; className: string }) {
  return (
    <ol className={className}>
      {LAYERS.map(({ name, text }, i) => {
        const on = i === active;
        return (
          <li key={name} className={`transition-colors duration-300 ${on ? "" : "moving:text-soft/70"} ${single && !on && !(active < 0 && i === 0) ? "moving:hidden" : ""}`}>
            <div className="flex items-center gap-4 py-2.5">
              <span className={`h-0.5 w-5 origin-left rounded transition-[scale,background-color] duration-300 ${i < LAST ? "bg-mistake" : "bg-memory"} ${on ? "" : "moving:scale-x-40 moving:bg-line"}`} />
              <h3 className="text-heading">{name}</h3>
            </div>
            <div className={`grid grid-rows-[1fr] transition-[grid-template-rows,opacity] duration-400 ease-glide ${on || (single && active < 0) ? "" : "moving:grid-rows-[0fr] moving:opacity-0"}`}>
              <p className="overflow-hidden pl-9 text-lead text-soft"><span className="block max-w-[27rem] pb-4">{text}</span></p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

const Plate = ({ i, children }: { i: number; children: ReactNode }) => (
  <div className="plate" style={{ "--i": i } as CSSProperties}>
    <div className="face text-[13px] leading-normal">{children}<div className="shade" /></div>
    <span className={`pin ${i < LAST ? "bg-mistake" : "bg-memory"}`} />
  </div>
);

const Head = ({ children }: { children: ReactNode }) => <p className="flex h-12 items-center gap-2 border-b border-line px-5 font-semibold">{children}</p>;

function CodePlate() {
  return (
    <>
      <Head>Your code</Head>
      <Code lines={TWO_SUM.code} mark={TWO_SUM.line} className="px-5 pt-2 !text-[11px] !leading-[30px]" />
    </>
  );
}

function NudgePlate() {
  return (
    <>
      <Head><span className="text-mistake">Something is off</span></Head>
      <p className="px-12 pt-24 font-voice text-[27px] leading-[1.12]">{TWO_SUM.nudge}</p>
    </>
  );
}

function TypesPlate() {
  return (
    <>
      <Head>Mistake type</Head>
      <ul className="grid grid-cols-2 gap-x-3 px-5 pt-2 text-[11px] text-soft">
        {MISTAKE_TYPES.map((type) => (
          <li key={type} className="flex h-[42px] items-center">{type === TWO_SUM.mistake ? <span className="stamp">{type}</span> : type}</li>
        ))}
      </ul>
    </>
  );
}

function HistoryPlate() {
  return (
    <>
      <Head>Last 8 checked problems</Head>
      <ul className="px-5 pt-1.5">
        {HISTORY.map(([title, repeated]) => (
          <li key={title} className={`flex h-[42px] items-center gap-3 border-b border-line/60 ${repeated ? "" : "text-soft"}`}>
            <span className={`size-2 rounded-full ${repeated ? "bg-mistake" : "bg-line"}`} />
            {title}
          </li>
        ))}
      </ul>
    </>
  );
}

function WarningPlate() {
  return (
    <>
      <Head>{SUBARRAY_SUM.title} <span className="text-xs font-medium text-mistake">{SUBARRAY_SUM.difficulty}</span></Head>
      <div className="p-4 text-[14px] leading-[1.55]">
        <p className="rounded-lg border border-memory/50 bg-memory/15 p-3.5">
          <strong className="font-semibold text-memory-soft">Watch for: update order.</strong> It caught you in 3 of your last 8 checked problems, and it is a common trap here too.
        </p>
        <ol className="mt-5 grid gap-3.5 text-soft">
          {SUBARRAY_SUM.hints.map((hint, i) => (
            <li key={i} className="flex gap-3 text-[13px]"><span className="w-3 tabular-nums">{i + 1}</span>{hint.stage}</li>
          ))}
        </ol>
      </div>
      <p className="absolute inset-x-4 bottom-4 rounded-lg bg-fg py-2.5 text-center font-medium text-ground">Show first hint</p>
    </>
  );
}
