"use client";

import { useRef } from "react";
import { useScene } from "@/lib/scene";
import { InstallButton } from "./install-button";
import { Reveal, Title } from "./reveal";
import { Skyline } from "./skyline";

/** The skyline again. As it comes up, every mistake in it turns into something remembered. */
export function Closing() {
  const root = useRef<HTMLElement>(null);

  useScene(root, ({ gsap }) => {
    const timeline = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: root.current, start: "top 75%", end: "bottom bottom", scrub: 0.5 } });
    timeline.from("[data-dusk]", { opacity: 0, duration: 1 }, 0);
    timeline.fromTo(".mark", { stroke: "#f5b83d" }, { stroke: "#8b7cff", duration: 0.35, stagger: 0.12 }, 0.35);
  });

  return (
    <section ref={root} aria-labelledby="closing-title" className="relative overflow-hidden">
      <div data-dusk className="absolute inset-0 bg-[linear-gradient(to_bottom,var(--color-ground),#12101f_70%)]" />
      <Skyline to="onward" className="remembered h-[360px] [mask-image:linear-gradient(to_top,#000_20%,transparent)] lg:h-[58%]" />
      <div className="shell relative flex min-h-[88svh] flex-col justify-center pb-64 pt-section lg:pb-72">
        <Title id="closing-title" lines={["Open the problem", "you’re stuck on"]} className="!text-hero max-sm:!text-[clamp(2.3rem,11.4vw,3.4rem)]" />
        <Reveal delay={0.2} className="mt-12 flex flex-wrap items-center gap-x-7 gap-y-4">
          <InstallButton magnetic className="h-14 px-8 text-[18px]" />
          <p className="text-soft">Installs from GitHub for now. The steps are on the next page.</p>
        </Reveal>
      </div>
    </section>
  );
}
