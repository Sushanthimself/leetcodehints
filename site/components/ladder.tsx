"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useState } from "react";
import { TWO_SUM } from "@/lib/content";
import { Reveal, Title } from "./reveal";

/** The solution as a shape only. You can see it is there without reading any of it. */
const SEALED = [[0, 34], [1, 52], [2, 20], [2, 58], [3, 44], [4, 50], [3, 22]];

/** Five hints, opened one at a time, with the answer sealed underneath. */
export function Ladder() {
  const [shown, setShown] = useState(1);
  const { hints, title } = TWO_SUM;
  const done = shown === hints.length;

  return (
    <section aria-labelledby="ladder-title" className="shell grid gap-14 py-section lg:grid-cols-[minmax(0,1fr)_minmax(0,1.04fr)] lg:gap-14 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.18fr)] xl:gap-20">
      <div className="lg:sticky lg:top-36 lg:self-start">
        <Title id="ladder-title" lines={["Hints that stop", "before the answer"]} />
        <Reveal delay={0.1}>
          <p className="mt-7 max-w-[28rem] text-lead text-soft">The first ones only ask a question. Later ones name the technique, then the steps. You decide where to stop.</p>
          <div className="mt-9 flex items-center gap-6">
            <button type="button" onClick={() => setShown(done ? 1 : shown + 1)} className="h-12 min-w-40 rounded-full border border-line px-6 font-medium transition-[background-color,scale] duration-100 hover:bg-surface active:scale-[0.97]">
              {done ? "Start over" : "Next hint"}
            </button>
            <p className="text-soft tabular-nums" role="status">{shown} of {hints.length} open</p>
          </div>
        </Reveal>
      </div>

      <div>
        <p className="pb-5 text-soft">Hints for {title}</p>
        <ol className="border-t border-line">
          {hints.map((hint, i) => {
            const open = i < shown;
            return (
              <li key={i} className="relative border-b border-line">
                <m.span initial={false} animate={{ scaleX: open ? 1 : 0 }} transition={{ duration: 0.7 }} className="absolute inset-x-0 -top-px h-px origin-left bg-memory" />
                <div className="grid grid-cols-[88px_1fr] gap-x-4 py-5 sm:grid-cols-[132px_1fr]">
                  <h3 className={`pt-1 text-[15px] transition-colors duration-300 ${open ? "" : "text-soft"}`}>{hint.stage}</h3>
                  <div className="min-h-7">
                    <AnimatePresence initial={false}>
                      {open && (
                        <m.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0, transition: { duration: 0.2 } }} transition={{ duration: 0.45 }} className="overflow-hidden">
                          <p className="pb-1 font-voice text-voice">{hint.text}</p>
                        </m.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </li>
            );
          })}
          <li className="grid grid-cols-[88px_1fr] gap-x-4 pt-6 sm:grid-cols-[132px_1fr]">
            <h3 className="text-[15px] text-soft">Solution</h3>
            <div>
              <div className="grid gap-2.5" aria-hidden="true">
                {SEALED.map(([indent, width], i) => (
                  <span key={i} className="block h-1.5 rounded-full bg-line" style={{ marginLeft: `${indent * 6}%`, width: `${width}%` }} />
                ))}
              </div>
              <p className="mt-6 text-soft">Stays closed until you ask for it, and asks if you are sure.</p>
            </div>
          </li>
        </ol>
      </div>
    </section>
  );
}
