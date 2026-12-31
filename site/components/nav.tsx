"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { REPO } from "@/lib/links";
import { InstallButton } from "./install-button";
import { Logo } from "./logo";

const LINKS = [
  { href: "/#inside", label: "How it works" },
  { href: "/#features", label: "Features" },
  { href: "/#pricing", label: "Pricing" },
  { href: REPO, label: "GitHub" },
];

export function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setScrolled(!entry.isIntersecting));
    if (top.current) observer.observe(top.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    const wide = matchMedia("(min-width: 768px)");
    const close = () => setOpen(false);
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      close();
      toggle.current?.focus();
    };
    document.documentElement.style.overflow = "hidden";
    wide.addEventListener("change", close);
    addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflow = "";
      wide.removeEventListener("change", close);
      removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <div ref={top} className="absolute top-0 h-6 w-px" aria-hidden="true" />
      <header
        className={`fixed inset-x-0 top-0 z-40 border-b transition-[background-color,border-color,backdrop-filter] duration-300 ${
          open ? "border-line bg-ground" : scrolled ? "border-line/70 bg-ground/75 backdrop-blur-md" : "border-transparent"
        }`}
      >
        <nav aria-label="Main" className="shell flex h-bar items-center justify-between">
          <Link href="/" className="flex min-h-11 items-center" onClick={() => setOpen(false)}>
            <Logo />
          </Link>
          <ul className="hidden items-center gap-1 text-[15px] text-soft md:flex">
            {LINKS.map(({ href, label }) => (
              <li key={href}>
                <a href={href} className="group relative flex min-h-11 items-center px-4 transition-colors duration-150 hover:text-fg">
                  {label}
                  <span className="absolute inset-x-4 bottom-2.5 h-px origin-left scale-x-0 bg-memory transition-transform duration-300 ease-glide group-hover:scale-x-100" />
                </a>
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-2">
            <InstallButton className="h-10 px-4 text-[15px] max-[380px]:hidden" />
            <button ref={toggle} type="button" className="relative -mr-2.5 size-11 md:hidden" aria-expanded={open} aria-controls="menu" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}>
              <span className={`absolute left-3 top-1/2 h-px w-5 bg-current transition-transform duration-200 ${open ? "rotate-45" : "-translate-y-1"}`} />
              <span className={`absolute left-3 top-1/2 h-px w-5 bg-current transition-transform duration-200 ${open ? "-rotate-45" : "translate-y-1"}`} />
            </button>
          </div>
        </nav>
      </header>
      <AnimatePresence>
        {open && (
          <m.div id="menu" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="fixed inset-0 top-bar z-30 overflow-y-auto bg-ground md:hidden">
            <ul className="shell pt-6">
              {LINKS.map(({ href, label }, i) => (
                <m.li key={href} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.03 * i }} className="border-b border-line">
                  <a href={href} onClick={() => setOpen(false)} className="flex min-h-18 items-center text-heading">{label}</a>
                </m.li>
              ))}
            </ul>
            <div className="shell py-8"><InstallButton className="h-13 px-7 text-[17px]" /></div>
          </m.div>
        )}
      </AnimatePresence>
    </>
  );
}
