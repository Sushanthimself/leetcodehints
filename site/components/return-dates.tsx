"use client";

import * as m from "motion/react-m";
import { useState } from "react";
import { Reveal, Title } from "./reveal";

/* The same rule as gapFor() in extension/src/memory.js. */
const HELP = [
  { label: "Opened the solution", days: 2 },
  { label: "3 or more hints", days: 3 },
  { label: "1 or 2 hints", days: 7 },
  { label: "No help", days: 21 },
];
const SPAN = 21;

/** Choose how much help a problem took, and see when it comes back. */
export function ReturnDates() {
  const [choice, setChoice] = useState(2);
  const { days } = HELP[choice];

  return (
    <section aria-labelledby="return-title" className="shell py-section">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-end">
        <Title id="return-title" lines={["The more help it took,", "the sooner it’s back"]} />
        <Reveal delay={0.1}>
          <p className="max-w-[30rem] text-lead text-soft">Solved problems return for review with their old hints hidden, so it is a real test. Solve one again with no help and the wait doubles, up to 180 days.</p>
        </Reveal>
      </div>

      <Reveal className="mt-14 lg:mt-20">
        <fieldset>
          <legend className="text-soft">How much help did you need?</legend>
          <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line lg:grid-cols-4">
            {HELP.map(({ label }, i) => (
              <label key={label} className="relative flex min-h-16 cursor-pointer items-center bg-ground px-5 text-soft transition-colors duration-150 has-checked:text-fg has-focus-visible:z-10 has-focus-visible:outline-2 has-focus-visible:outline-memory-soft hover:text-fg">
                <input type="radio" name="help" className="sr-only" checked={choice === i} onChange={() => setChoice(i)} />
                {choice === i && <m.span layoutId="help" className="absolute inset-0 bg-surface" transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }} />}
                <span className="relative">{label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-16 grid items-end gap-x-16 gap-y-12 lg:grid-cols-[auto_minmax(0,1fr)]">
          <p role="status" className="flex items-baseline gap-4 lg:min-w-[25rem]">
            <span className="text-[clamp(6rem,13vw,12.5rem)] font-medium leading-[0.74] tracking-[-0.07em] tabular-nums">{days}</span>
            <span className="text-heading text-soft">days</span>
          </p>
          <div aria-hidden="true">
            <div className="relative h-28">
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" fill="none">
                <m.path initial={false} animate={{ d: arc(days) }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} stroke="var(--color-memory)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
              </svg>
            </div>
            <div className="relative flex items-end justify-between">
              {Array.from({ length: SPAN + 1 }, (_, day) => (
                <span key={day} className={`w-px transition-[height,background-color] duration-300 ${day === 0 || day === days ? "h-6 bg-fg" : day < days ? "h-3 bg-memory" : "h-3 bg-line"}`} />
              ))}
            </div>
            <div className="relative mt-3 h-6 text-[14px] text-soft">
              <span className="absolute left-0">Solved</span>
              <m.span initial={false} animate={{ left: `${(days / SPAN) * 100}%` }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} className={`absolute whitespace-nowrap text-fg ${days === SPAN ? "-translate-x-full" : days < 4 ? "max-sm:translate-x-8 sm:translate-x-0" : "-translate-x-1/2"}`}>
                Back for review
              </m.span>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

function arc(days: number) {
  const end = (days / SPAN) * 100;
  const rise = 30 + days * 3.2; // Longer waits throw a higher arc.
  return `M 0 100 Q ${end / 2} ${100 - rise * 2} ${end} 100`;
}
