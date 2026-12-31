import { Check, Minus } from "lucide-react";
import { REPO } from "@/lib/links";
import { InstallButton } from "./install-button";
import { Reveal, Title } from "./reveal";

const ROWS: [feature: string, free: string | boolean, pro: string | boolean][] = [
  ["Hints for any problem you open", true, true],
  ["Checks of your own code", "10 a day", "More"],
  ["Mistakes you repeat, and warnings", true, true],
  ["Review dates", true, true],
  ["Solutions, if you ask", true, true],
  ["History shared between your computers", false, true],
];

function Cell({ value }: { value: string | boolean }) {
  if (typeof value === "string") return value;
  return value ? <><Check className="size-5 text-good" aria-hidden="true" /><span className="sr-only">Yes</span></> : <><Minus className="size-5 text-line" aria-hidden="true" /><span className="sr-only">No</span></>;
}

export function Pricing() {
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="shell py-section">
      <Title id="pricing-title" lines={["Free today"]} />
      <Reveal delay={0.1}>
        <p className="mt-6 max-w-[34rem] text-lead text-soft">Everything it does now costs nothing. A paid plan may come later, for people who want more checks and a history that follows them.</p>
      </Reveal>
      <Reveal className="mt-14 lg:mt-20">
        <table className="w-full table-fixed text-left">
          <caption className="sr-only">What each plan includes</caption>
          <colgroup><col className="w-[44%] lg:w-1/2" /><col /><col /></colgroup>
          <thead>
            <tr className="align-bottom">
              <td />
              <th scope="col" className="pb-6 pr-4 font-medium lg:pb-10">
                <span className="block text-soft">Free</span>
                <span className="mt-1 block text-title">$0</span>
              </th>
              <th scope="col" className="pb-6 font-medium lg:pb-10">
                <span className="block text-soft">Pro</span>
                <span className="mt-1 block text-heading lg:pb-2">Not out yet</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([feature, free, pro]) => (
              <tr key={feature} className="border-t border-line">
                <th scope="row" className="py-4 pr-5 font-normal lg:py-5 lg:text-lead">{feature}</th>
                <td className="py-4 pr-4 lg:text-lead"><Cell value={free} /></td>
                <td className="py-4 text-soft lg:text-lead"><Cell value={pro} /></td>
              </tr>
            ))}
            <tr className="border-t border-line align-top">
              <td />
              <td className="pr-3 pt-7"><InstallButton className="h-12 px-6 max-sm:h-11 max-sm:px-4 max-sm:text-[14px]" /></td>
              <td className="pt-7"><a href={REPO} className="text-link inline-flex min-h-12 items-center text-soft hover:text-fg max-sm:text-[14px]">Follow on GitHub</a></td>
            </tr>
          </tbody>
        </table>
      </Reveal>
    </section>
  );
}
