"use client";

import { useRef, useState, type CSSProperties } from "react";
import { REPEATED } from "@/lib/content";
import { useScene } from "@/lib/scene";
import { Code } from "./code";
import { Title } from "./reveal";

/* The track is measured in these fixed units, so the page's height is known before any script runs. */
const SHEET = 460;
const GAP = 150;
const LEAD = 420;
const END = 620;
const TRACK = LEAD + REPEATED.problems.length * (SHEET + GAP) + END + 120;
const DROP = [36, 0, 64]; // How far each sheet hangs below the line, so the thread has somewhere to go.
const HEADER = 52;
const ROW = 23;

const left = (i: number) => LEAD + i * (SHEET + GAP);
const lineY = (i: number) => DROP[i] + HEADER + 20 + (REPEATED.problems[i].line - 0.5) * ROW;
const stampY = (i: number) => DROP[i] + HEADER / 2;

/** Out of one sheet beside its stamp, into the next beside the marked line, and finally into the warning. */
const thread = [
  `M-40 ${lineY(0) + 70}C${left(0) - 210} ${lineY(0) + 70} ${left(0) - 150} ${lineY(0)} ${left(0)} ${lineY(0)}`,
  ...REPEATED.problems.map((_, i) => {
    const from = { x: left(i) + SHEET, y: stampY(i) };
    const to = i < REPEATED.problems.length - 1 ? { x: left(i + 1), y: lineY(i + 1) } : { x: left(i + 1), y: 150 };
    const middle = (from.x + to.x) / 2;
    return `M${from.x} ${from.y}C${middle} ${from.y} ${middle} ${to.y} ${to.x} ${to.y}`;
  }),
];

/** Three problems, one mistake. Scrolling down moves along them. */
export function SameMistake() {
  const root = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(REPEATED.problems.length);

  useScene(root, ({ gsap, wide }) => {
    const { problems } = REPEATED;
    if (!wide) {
      setSeen(0);
      const sheets = gsap.utils.toArray<HTMLElement>("[data-sheet]", root.current);
      sheets.forEach((sheet, i) => gsap.to({}, { scrollTrigger: { trigger: sheet, start: "top 60%", onEnter: () => setSeen(i + 1), onLeaveBack: () => setSeen(i) } }));
      return () => setSeen(problems.length);
    }

    const distance = () => TRACK - document.documentElement.clientWidth;
    const timeline = gsap.timeline({
      defaults: { ease: "none" },
      onUpdate: () => count(),
      scrollTrigger: { trigger: root.current, start: "top top", end: "bottom bottom", scrub: 0.5, invalidateOnRefresh: true },
    });
    const track = root.current!.querySelector("[data-track]")!;
    const count = () => {
      const moved = -Number(gsap.getProperty(track, "x"));
      setSeen(problems.filter((_, i) => left(i) + SHEET * 0.5 < moved + innerWidth * 0.62).length);
    };
    setSeen(0);
    timeline.to(track, { x: () => -distance(), duration: 1 }, 0);
    // Each piece of thread is drawn as its stretch of track crosses the middle of the screen.
    gsap.utils.toArray<SVGPathElement>("[data-thread]").forEach((path, i) => {
      const start = i ? left(i - 1) + SHEET : LEAD - 200;
      const at = () => gsap.utils.clamp(0, 0.86, (start - innerWidth * 0.62) / distance());
      timeline.fromTo(path, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.14 }, at());
    });
    timeline.to({}, { duration: 0.16 }); // Time to read the warning before the page moves on.
    return () => setSeen(problems.length);
  });

  return (
    <section
      ref={root}
      aria-labelledby="same-title"
      className="relative lg:moving:h-[calc(125svh+var(--track)-100vw)]"
      style={{ "--track": `${TRACK}px` } as CSSProperties}
    >
      <div className="max-lg:py-section lg:moving:sticky lg:moving:top-0 lg:moving:flex lg:moving:h-svh lg:moving:flex-col lg:moving:justify-center lg:moving:overflow-hidden lg:moving:pt-bar [@media(min-width:1024px)]:[html:not(.motion)_&]:py-section">
        <div className="shell flex items-end justify-between gap-10">
          <Title id="same-title" lines={["Different problems,", "same mistake"]} className="lg:moving:[@media(max-height:799px)]:text-[3.25rem]" />
          <Count n={seen} />
        </div>

        <div data-track className="shell relative mt-12 grid grid-cols-[minmax(0,1fr)] gap-8 xl:[html:not(.motion)_&]:grid-cols-3 lg:moving:mt-10 lg:moving:[@media(min-height:800px)]:mt-16 lg:moving:block lg:moving:h-[430px] lg:moving:w-[var(--track)] lg:moving:max-w-none lg:moving:p-0">
          <svg width={TRACK} height="430" className="pointer-events-none absolute left-0 top-0 hidden overflow-visible lg:moving:block" fill="none" aria-hidden="true">
            {thread.map((d, i) => <path key={i} data-thread d={d} pathLength="1" strokeDasharray="1" stroke="var(--color-memory)" strokeWidth="2" />)}
          </svg>
          <ol className="contents">
            {REPEATED.problems.map((problem, i) => (
              <li
                key={problem.title}
                data-sheet
                data-marked={i < seen}
                className="edge w-full max-w-[560px] rounded-xl md:max-lg:even:ml-auto lg:moving:absolute lg:moving:top-[var(--drop)] lg:moving:left-[var(--left)] lg:moving:w-[460px]"
                style={{ "--left": `${left(i)}px`, "--drop": `${DROP[i]}px` } as CSSProperties}
              >
                <div className="flex min-h-13 items-center justify-between gap-3 border-b border-line px-5 max-sm:flex-col max-sm:items-start max-sm:gap-1.5 max-sm:py-3.5">
                  <h3 className="truncate font-semibold">{problem.title}</h3>
                  <span className="stamp">{REPEATED.mistake}</span>
                </div>
                <Code lines={problem.code} mark={problem.line} className="overflow-hidden px-5 pb-4 pt-5 max-sm:text-[11px]" />
                <p className="border-t border-line px-5 py-4 text-soft">{problem.nudge}</p>
              </li>
            ))}
          </ol>
          <div className="mt-4 xl:col-span-3 lg:moving:absolute lg:moving:left-[var(--left)] lg:moving:top-4 lg:moving:mt-0 lg:moving:w-[620px]" style={{ "--left": `${left(REPEATED.problems.length)}px` } as CSSProperties}>
            <p className="text-soft">Next up: {REPEATED.next}</p>
            <p className="mt-4 rounded-xl border border-memory/50 bg-memory/12 p-6 text-heading lg:p-7">
              <strong className="font-medium text-memory-soft">Watch for: {REPEATED.mistake.toLowerCase()}.</strong> It caught you in 3 of your last 3 checked problems, and it is a common trap here too.
            </p>
            <p className="mt-7 max-w-[22ch] font-voice text-voice">{REPEATED.tip}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Count({ n }: { n: number }) {
  return (
    <div className="hidden items-center gap-5 text-right sm:flex">
      <p className="text-[15px] leading-snug text-soft">{n === 1 ? "problem" : "problems"} caught by<br />an empty or tiny input</p>
      <p className="h-[1em] overflow-hidden text-title text-mistake tabular-nums">
        <span className="sr-only">{n}</span>
        <span className="block transition-transform duration-500 ease-glide" style={{ transform: `translateY(${-n * 25}%)` }} aria-hidden="true">
          {[0, 1, 2, 3].map((digit) => <span key={digit} className="block h-[1em] leading-none">{digit}</span>)}
        </span>
      </p>
    </div>
  );
}
