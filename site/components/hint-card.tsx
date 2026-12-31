"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { Minus } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { Lesson } from "@/lib/content";

type Check = "idle" | "reading" | "done";
type Props = {
  lesson: Lesson;
  /** Hints already open when the card appears. */
  opened?: number;
  onCheck?: (found: boolean) => void;
  onMinimise?: () => void;
  onDragStart?: (event: PointerEvent) => void;
  className?: string;
};

const CHECKS = 10;
const unfold = { initial: { height: 0, opacity: 0 }, animate: { height: "auto", opacity: 1 }, exit: { height: 0, opacity: 0 }, transition: { duration: 0.26, ease: [0.22, 1, 0.36, 1] } } as const;

/** The extension's card, working on a prepared example. Nothing here is sent anywhere. */
export function HintCard({ lesson, opened = 1, onCheck, onMinimise, onDragStart, className = "" }: Props) {
  const [tab, setTab] = useState<"problem" | "patterns">("problem");
  const [shown, setShown] = useState(opened);
  const [deeper, setDeeper] = useState<number[]>([]);
  const [check, setCheck] = useState<Check>("idle");
  const [used, setUsed] = useState(0);
  const body = useRef<HTMLDivElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  /** Scrolls inside the card only. scrollIntoView would move the whole page. */
  function follow(selector: string) {
    const go = () => {
      const box = body.current;
      const part = box?.querySelector<HTMLElement>(selector);
      if (!box || !part) return;
      const below = part.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom + 16;
      const calm = !document.documentElement.classList.contains("motion");
      if (below > 0) box.scrollBy({ top: below, behavior: calm ? "auto" : "smooth" });
    };
    timers.current.push(setTimeout(go, 290));
  }

  function next() {
    setShown(shown + 1);
    follow(`[data-step="${shown}"]`);
  }

  function runCheck() {
    if (check === "reading" || used >= CHECKS) return;
    setCheck("reading");
    onCheck?.(false);
    follow("[data-result]");
    timers.current.push(
      setTimeout(() => {
        setCheck("done");
        setUsed((n) => n + 1);
        onCheck?.(true);
        follow("[data-result]");
      }, 1300),
    );
  }

  function restart() {
    setShown(opened);
    setDeeper([]);
    setCheck("idle");
    onCheck?.(false);
    body.current?.scrollTo({ top: 0 });
  }

  const { warning, mistake } = lesson;
  const difficulty = lesson.difficulty === "Easy" ? "text-good" : "text-mistake";

  return (
    <section aria-label={`Example hint card for ${lesson.title}`} className={`edge flex w-full flex-col overflow-hidden rounded-xl text-[14px] leading-[1.55] tracking-[-0.005em] ${className}`}>
      <header onPointerDown={onDragStart} className={`flex h-12 flex-none select-none items-center gap-2 border-b border-line pl-4 pr-1.5 ${onDragStart ? "lg:cursor-grab lg:touch-none lg:active:cursor-grabbing" : ""}`}>
        <h3 className="truncate font-semibold">{lesson.title}</h3>
        <span className={`text-xs font-medium ${difficulty}`}>{lesson.difficulty}</span>
        {onMinimise && (
          <button type="button" onClick={onMinimise} onPointerDown={(event) => event.stopPropagation()} aria-label="Minimise card" className="ml-auto grid size-9 place-items-center max-lg:size-11 rounded-md text-soft hover:bg-raised hover:text-fg">
            <Minus className="size-4" aria-hidden="true" />
          </button>
        )}
      </header>

      <div role="group" aria-label="Card view" className="flex flex-none gap-4 border-b border-line px-4">
        {(["problem", "patterns"] as const).map((name) => (
          <button key={name} type="button" aria-pressed={tab === name} onClick={() => setTab(name)} className={`relative min-h-10 transition-colors ${tab === name ? "text-fg" : "text-soft hover:text-fg"}`}>
            {name === "problem" ? "This problem" : "Your patterns"}
            {tab === name && <m.span layoutId={`tab-${lesson.title}`} className="absolute inset-x-0 -bottom-px h-0.5 bg-fg" transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }} />}
          </button>
        ))}
      </div>

      <div ref={body} className="min-h-0 flex-1 overflow-y-auto p-4 [scrollbar-color:var(--color-line)_transparent] [scrollbar-width:thin]">
        {tab === "patterns" ? (
          <Patterns lesson={lesson} />
        ) : (
          <div className="grid gap-3">
            <p className="rounded-lg bg-raised p-3">
              <strong className="font-semibold text-memory-soft">Watch for: {mistake.toLowerCase()}.</strong> It caught you in {warning.count} of your last {warning.of} checked problems, and it is a common trap here too.
            </p>
            <ol className="grid gap-3">
              {lesson.hints.map((hint, i) => (
                <li key={i} data-step={i} className="grid grid-cols-[20px_1fr] gap-2">
                  <span className="text-xs font-semibold leading-5 text-soft tabular-nums">{i + 1}</span>
                  <div>
                    <p className="text-xs font-semibold leading-5 text-soft">{hint.stage}</p>
                    <AnimatePresence initial={false}>
                      {i < shown && (
                        <m.div {...unfold} className="overflow-hidden">
                          <p>{hint.text}</p>
                          <AnimatePresence initial={false}>
                            {deeper.includes(i) && (
                              <m.p {...unfold} className="overflow-hidden text-soft">
                                <span className="mt-2 block border-l-2 border-line pl-3">{hint.deeper}</span>
                              </m.p>
                            )}
                          </AnimatePresence>
                          <button type="button" aria-expanded={deeper.includes(i)} onClick={() => setDeeper(deeper.includes(i) ? deeper.filter((n) => n !== i) : [...deeper, i])} className="text-link mt-1 min-h-7 text-[13px] max-lg:min-h-10 text-soft hover:text-fg">
                            {deeper.includes(i) ? "Show less" : "Go deeper"}
                          </button>
                        </m.div>
                      )}
                    </AnimatePresence>
                  </div>
                </li>
              ))}
            </ol>
            <div role="status" data-result>
              {check === "reading" && (
                <p className="rounded-lg bg-raised p-3"><span className="shine">Reading your code…</span></p>
              )}
              {check === "done" && (
                <m.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28 }} data-marked="true" className="grid gap-1 rounded-lg bg-raised p-3">
                  <p className="font-semibold text-mistake">Something is off</p>
                  <p className="text-xs font-medium text-soft"><span className="stamp mr-1">{mistake}</span> line {lesson.line}</p>
                  <p>{lesson.nudge}</p>
                </m.div>
              )}
            </div>
          </div>
        )}
      </div>

      {tab === "problem" && (
        <footer className="grid flex-none gap-2 border-t border-line px-4 py-3">
          <div className="flex gap-2">
            {shown < lesson.hints.length && (
              <button type="button" onClick={next} className="min-h-10 flex-1 rounded-lg border border-line font-medium transition-[background-color,scale] duration-100 hover:bg-raised active:scale-[0.97]">Next hint</button>
            )}
            <button type="button" onClick={runCheck} disabled={check === "reading"} className="min-h-10 flex-1 rounded-lg bg-fg font-medium text-ground transition-[opacity,scale] duration-100 hover:opacity-90 active:scale-[0.97] disabled:opacity-60">Check my code</button>
          </div>
          <div className="flex min-h-7 items-center justify-between text-xs text-soft">
            <span>{CHECKS - used} checks left today</span>
            {(shown > opened || check === "done") && <button type="button" onClick={restart} className="text-link min-h-7 hover:text-fg">Start over</button>}
          </div>
        </footer>
      )}
    </section>
  );
}

function Patterns({ lesson }: { lesson: Lesson }) {
  const weeks: [week: string, hints: number][] = [["7 Dec", 3.4], ["14 Dec", 2.6], ["21 Dec", 1.8]];
  return (
    <div className="grid gap-6">
      <div className="grid gap-1">
        <h4 className="font-semibold">Mistakes you repeat</h4>
        <p className="flex items-baseline justify-between"><span>{lesson.mistake}</span><span className="text-xs text-soft">{lesson.warning.count} of {lesson.warning.of} problems</span></p>
        <p className="text-soft">{lesson.tip}</p>
      </div>
      <div className="grid gap-1">
        <h4 className="font-semibold">To review today</h4>
        <p>Valid Parentheses</p>
        <p className="text-xs text-soft">Last time you used 2 hints</p>
      </div>
      <div className="grid gap-1.5">
        <h4 className="font-semibold">Hints needed per problem</h4>
        {weeks.map(([week, hints], i) => (
          <div key={week} className="grid grid-cols-[96px_1fr_24px] items-center gap-3 text-[13px] tabular-nums">
            <span className="text-soft">Week of {week}</span>
            <m.span initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.4, delay: i * 0.04 }} className="block h-2 origin-left rounded-r bg-soft" style={{ width: `${(hints / 3.4) * 100}%` }} />
            <span className="text-right">{hints}</span>
          </div>
        ))}
      </div>
      <p className="text-xs text-soft">Kept on this device only.</p>
    </div>
  );
}
