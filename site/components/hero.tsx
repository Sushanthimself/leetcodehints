import { ArrowDown } from "lucide-react";
import type { CSSProperties } from "react";
import { HeroProduct } from "./hero-product";
import { InstallButton } from "./install-button";
import { Skyline } from "./skyline";

const LINES = [["Don’t", "get", "stuck"], ["the", "same", "way"], ["twice."]];
const at = (time: string) => ({ "--at": time }) as CSSProperties;

export function Hero() {
  let n = 0;
  return (
    <section className="relative overflow-hidden">
      <Skyline to="card" className="h-[440px] [mask-image:linear-gradient(to_top,#000_24%,transparent_82%)] lg:h-[54%]" />
      <div className="shell relative grid items-center gap-14 pb-24 pt-32 lg:min-h-svh lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] lg:gap-8 lg:pb-28 lg:pt-24">
        <div>
          <h1 className="text-hero">
            {LINES.map((words) => (
              <span key={words[0]} className="block whitespace-nowrap">
                {words.map((word, i) => (
                  <span key={word}>
                    <span className="rise"><span style={{ "--n": n++ } as CSSProperties}>{word}</span></span>
                    {i < words.length - 1 && " "}
                  </span>
                ))}{" "}
              </span>
            ))}
          </h1>
          <p className="follow mt-8 max-w-[31rem] text-lead text-soft" style={at("620ms")}>
            LeetCode Hints is a free Chrome extension. It gives you one hint at a time, checks your own code, and warns you before a mistake you keep making.
          </p>
          <div className="follow mt-10 flex flex-wrap items-center gap-x-7 gap-y-4" style={at("820ms")}>
            <InstallButton magnetic className="h-13 px-7 text-[17px]" />
            <a href="#inside" className="group inline-flex min-h-11 items-center gap-2 text-[17px] text-soft transition-colors hover:text-fg">
              See how it works
              <ArrowDown className="size-4 transition-transform duration-300 ease-glide group-hover:translate-y-0.5" aria-hidden="true" />
            </a>
          </div>
        </div>
        <HeroProduct />
      </div>
    </section>
  );
}
