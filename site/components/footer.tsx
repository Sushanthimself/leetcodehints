import { INSTALL, ISSUES, LICENSE, REPO } from "@/lib/links";
import { Logo } from "./logo";

const LINKS = [
  { href: INSTALL, label: "Install" },
  { href: "/privacy", label: "Privacy policy" },
  { href: REPO, label: "Source code" },
  { href: ISSUES, label: "Report a problem" },
  { href: LICENSE, label: "MIT licence" },
];

export function Footer() {
  return (
    <footer className="border-t border-line bg-ground">
      <div className="shell flex flex-col gap-10 py-12 md:flex-row md:items-center md:justify-between">
        <div>
          <Logo />
          <p className="mt-2 text-[14px] text-soft">Not affiliated with LeetCode.</p>
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-7 gap-y-1 text-[15px] text-soft">
            {LINKS.map(({ href, label }) => (
              <li key={label}><a href={href} className="flex min-h-11 items-center transition-colors duration-150 hover:text-fg">{label}</a></li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
