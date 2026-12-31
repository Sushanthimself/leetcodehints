"use client";

import { useEffect, type RefObject } from "react";

type Gsap = typeof import("gsap").gsap;
type Trigger = typeof import("gsap/ScrollTrigger").ScrollTrigger;
export type Scene = { gsap: Gsap; ScrollTrigger: Trigger; wide: boolean };

let loading: Promise<{ gsap: Gsap; ScrollTrigger: Trigger }> | undefined;

/** GSAP is only fetched when a scene is about to come into view. */
function load() {
  loading ??= Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(([{ gsap }, { ScrollTrigger }]) => {
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });
    // Anything that changes the page's height, such as opening a hint, moves the scenes below it.
    let last = document.documentElement.scrollHeight;
    let timer: ReturnType<typeof setTimeout>;
    new ResizeObserver(() => {
      const height = document.documentElement.scrollHeight;
      if (height === last) return;
      last = height;
      clearTimeout(timer);
      timer = setTimeout(() => ScrollTrigger.refresh(true), 120); // true: not in the middle of a scroll.
    }).observe(document.body);
    return { gsap, ScrollTrigger };
  });
  return loading;
}

/**
 * Runs a scroll scene while motion is allowed, and undoes every change when the
 * component goes away, the layout changes, or someone turns on reduced motion.
 */
export function useScene(root: RefObject<HTMLElement | null>, build: (scene: Scene) => void | (() => void)) {
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    let media: gsap.MatchMedia | undefined;
    let gone = false;
    const near = new IntersectionObserver(
      async ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        const { gsap, ScrollTrigger } = await load();
        if (gone) return;
        media = gsap.matchMedia(element);
        // gsap only calls back when a condition matches, so "any" keeps phones included.
        media.add({ any: "all", calm: "(prefers-reduced-motion: reduce)", wide: "(min-width: 1024px)" }, (context) => {
          const { calm, wide } = context.conditions as { calm: boolean; wide: boolean };
          if (!calm) return build({ gsap, ScrollTrigger, wide }) ?? undefined;
        });
      },
      { rootMargin: "120% 0px" },
    );
    near.observe(element);
    return () => {
      gone = true;
      near.disconnect();
      media?.revert();
    };
    // No dependencies: a scene is built once, from the markup it owns.
  }, []);
}
