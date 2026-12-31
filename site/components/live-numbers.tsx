"use client";

import { useEffect, useState } from "react";

const NUMBERS = [
  ["live", "using it right now"],
  ["users", "people so far"],
  ["weekly", "active this week"],
  ["hints", "hints opened"],
  ["checks", "code checks"],
] as const;

type Stats = Partial<Record<(typeof NUMBERS)[number][0], number>>;

/** Real usage from /api/stats. Shows nothing until there is something to show. */
export function LiveNumbers() {
  const [stats, setStats] = useState<Stats>({});

  useEffect(() => {
    const refresh = async () => {
      if (document.hidden) return;
      try {
        const response = await fetch("/api/stats");
        if (response.ok) setStats(await response.json());
      } catch {
        // The page is complete without numbers.
      }
    };
    refresh();
    const timer = setInterval(refresh, 60000);
    return () => clearInterval(timer);
  }, []);

  const shown = NUMBERS.filter(([key]) => (stats[key] ?? 0) > 0);
  if (!shown.length) return null;
  return (
    <dl className="mt-14 flex flex-wrap gap-x-14 gap-y-8 lg:mt-20">
      {shown.map(([key, label]) => (
        <div key={key} className="flex flex-col-reverse">
          <dt className="text-soft">{label}</dt>
          <dd className="text-title tabular-nums">{stats[key]!.toLocaleString("en")}</dd>
        </div>
      ))}
    </dl>
  );
}
