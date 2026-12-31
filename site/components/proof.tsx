import { ArrowUpRight } from "lucide-react";
import { source } from "@/lib/links";
import { LiveNumbers } from "./live-numbers";
import { Reveal, Title } from "./reveal";

const CLAIMS = [
  { claim: "We don’t store your code", detail: "Google’s Gemini reads it to write the review, and Google may use it to improve its products. We keep only the short review, for 24 hours.", file: "api/check.mjs" },
  { claim: "Your mistakes stay on your device", detail: "The history lives in your browser. We never see it.", file: "extension/src/memory.js" },
  { claim: "Hints are checked before anyone sees them", detail: "If they contain code or give the technique away early, they are written again.", file: "lib/packs.mjs" },
  { claim: "No account, no name, no email", detail: "Each install gets a random ID, and we count what it uses. Nothing ties it to you.", file: "api/register.mjs" },
];

/** No borrowed logos or quotes: each claim links to the code that keeps it. */
export function Proof() {
  return (
    <section aria-labelledby="proof-title" className="shell py-section">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-end">
        <Title id="proof-title" lines={["Every claim here", "has a source file"]} />
        <Reveal delay={0.1}>
          <p className="max-w-[30rem] text-lead text-soft">The whole project is open source, so you can check what it does with your code before you install it.</p>
        </Reveal>
      </div>
      <LiveNumbers />
      <ul className="mt-14 border-t border-line lg:mt-20">
        {CLAIMS.map(({ claim, detail, file }) => (
          <li key={file} className="border-b border-line">
            <a href={source(file)} className="group relative grid gap-x-10 gap-y-2 py-7 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_auto] lg:items-baseline lg:py-9">
              <span className="absolute inset-x-0 -bottom-px h-px origin-left scale-x-0 bg-memory transition-transform duration-500 ease-glide group-hover:scale-x-100 group-focus-visible:scale-x-100" />
              <span className="text-heading">{claim}</span>
              <span className="text-pretty text-soft">{detail}</span>
              <span className="flex items-center gap-2 font-mono text-[13px] text-soft transition-colors group-hover:text-memory-soft lg:w-56 lg:justify-end">
                {file}
                <ArrowUpRight className="size-4 flex-none transition-transform duration-300 ease-glide group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
