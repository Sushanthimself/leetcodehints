/**
 * Remembers how someone gets stuck. Everything here stays on their device.
 *
 * history = { [slug]: record }
 * record  = {
 *   title, difficulty, tags,
 *   checkedAt,                          when their code was last reviewed
 *   mistakes: { [type]: { at, label, tip } },   from the latest round of checks
 *   denied: [type],                     labels they said were wrong
 *   solves: [{ at, hints, saw, help }], help = hints used, or all of them if they saw the solution
 *   gap, due                            days until, and time of, the next review
 * }
 */
LCH.memory = (() => {
  const DAY = 86400000;
  const KEY = "history";
  const WINDOW = 10; // Weak spots look at this many recent problems, so old habits fade out.
  const NEEDED = 3; // Problems checked before any pattern is shown.
  const REPEATS = 2; // Problems a mistake must appear in to count as a pattern.
  const TOP_TRAPS = 2; // Only warn when the mistake is among a problem's most common ones.
  const LONGEST_GAP = 180;

  const startOfDay = (time) => new Date(time).setHours(0, 0, 0, 0);
  const sameDay = (a, b) => startOfDay(a) === startOfDay(b);
  const blank = () => ({ title: "", difficulty: "", tags: [], checkedAt: 0, mistakes: {}, denied: [], solves: [], gap: 0, due: 0 });

  function describe(record, problem) {
    if (!problem) return record;
    return { ...record, title: problem.title, difficulty: problem.difficulty, tags: problem.tags?.length ? problem.tags : record.tags };
  }

  /** The more help someone needed, the sooner the problem comes back. */
  function gapFor({ hints, saw }, earlierGap) {
    if (saw) return 2;
    if (hints >= 3) return 3;
    if (hints >= 1) return 7;
    return Math.min(LONGEST_GAP, earlierGap ? earlierGap * 2 : 21);
  }

  function noteCheck(record, { type, label, tip, firstThisRound, now }) {
    // A new round replaces the old one, so fixing a habit shows up.
    const base = firstThisRound ? { ...record, mistakes: {}, denied: [] } : record;
    const counts = type && !base.denied.includes(type);
    return { ...base, checkedAt: now, mistakes: counts ? { ...base.mistakes, [type]: { at: now, label, tip } } : base.mistakes };
  }

  function denyMistake(record, type) {
    const { [type]: _, ...mistakes } = record.mistakes;
    return { ...record, mistakes, denied: [...new Set([...record.denied, type])] };
  }

  function noteSolution(record, now) {
    return { ...record, gap: 2, due: now + 2 * DAY };
  }

  function noteSolved(record, { hints, saw, total, now }) {
    // Opening the solution schedules a review by itself. That is not an earlier solve.
    const gap = gapFor({ hints, saw }, record.solves.length ? record.gap : 0);
    const solves = [...record.solves, { at: now, hints, saw, help: saw ? total : hints }].slice(-10);
    return { ...record, solves, gap, due: now + gap * DAY };
  }

  const checked = (history) =>
    Object.entries(history)
      .filter(([, record]) => record.checkedAt)
      .sort((a, b) => b[1].checkedAt - a[1].checkedAt)
      .slice(0, WINDOW);

  function weakSpots(history) {
    const recent = checked(history);
    if (recent.length < NEEDED) return [];
    const spots = {};
    for (const [slug, record] of recent) {
      for (const [type, mistake] of Object.entries(record.mistakes)) {
        // Entries are newest first, so the first label and tip seen are the latest.
        spots[type] ??= { type, label: mistake.label, tip: mistake.tip, count: 0, of: recent.length, problems: [] };
        spots[type].count += 1;
        spots[type].problems.push({ slug, title: record.title });
      }
    }
    return Object.values(spots).filter((s) => s.count >= REPEATS).sort((a, b) => b.count - a.count);
  }

  /** A repeated mistake that is also a common trap in the problem being opened. */
  function warning(history, slug, trapTypes = []) {
    const { [slug]: _, ...others } = history;
    const traps = trapTypes.slice(0, TOP_TRAPS);
    return weakSpots(others).find((spot) => traps.includes(spot.type)) || null;
  }

  function reviews(history, now) {
    const planned = Object.entries(history)
      .filter(([, record]) => record.due)
      .map(([slug, record]) => ({ slug, title: record.title, due: record.due, last: lastTime(record) }))
      .sort((a, b) => a.due - b.due);
    const today = startOfDay(now);
    return { due: planned.filter((r) => isDue(r, now)), next: planned.find((r) => startOfDay(r.due) > today) || null };
  }

  function mondayOf(time) {
    const date = new Date(startOfDay(time));
    date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
    return date.getTime();
  }

  /** Average help per solved problem. Weeks with a single solve say too little to show. */
  function weeks(history) {
    const byWeek = new Map();
    for (const record of Object.values(history)) {
      for (const solve of record.solves) {
        const week = mondayOf(solve.at);
        byWeek.set(week, [...(byWeek.get(week) || []), solve.help]);
      }
    }
    const rows = [...byWeek]
      .filter(([, help]) => help.length >= 2)
      .sort((a, b) => a[0] - b[0])
      .slice(-6)
      .map(([week, help]) => ({ week, solved: help.length, average: Math.round((help.reduce((a, b) => a + b, 0) / help.length) * 10) / 10 }));
    return rows.length >= 2 ? rows : [];
  }

  /** What happened most recently: a solve, or only opening the solution. */
  function lastTime(record) {
    const solve = record?.solves.at(-1);
    const planned = record?.due ? record.due - record.gap * DAY : 0; // When the current review date was set.
    if (solve && solve.at >= planned) return { solved: true, at: solve.at, hints: solve.hints, saw: solve.saw };
    return planned ? { solved: false, at: planned, hints: 0, saw: true } : null;
  }

  const isDue = (record, now) => Boolean(record?.due) && startOfDay(record.due) <= startOfDay(now);

  function summary(history, now) {
    const done = checked(history).length;
    return { checked: done, missing: Math.max(0, NEEDED - done), weak: weakSpots(history), reviews: reviews(history, now), weeks: weeks(history), empty: !Object.keys(history).length };
  }

  const titleFrom = (slug) => slug.split("-").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");

  const read = async () => (await chrome.storage.local.get(KEY))[KEY] || {};

  /**
   * Several LeetCode tabs can be open, so each change starts from what is stored now.
   * change(record, stored) gets a complete record, plus the stored one or undefined.
   */
  function edit(slug, problem, change) {
    return navigator.locks.request("lch-history", async () => {
      const history = await read();
      const record = change(describe({ ...blank(), ...history[slug] }, problem), history[slug]);
      history[slug] = { ...record, title: record.title || titleFrom(slug) };
      await chrome.storage.local.set({ [KEY]: history });
      return history;
    });
  }

  /** Puts a record back as it was, or removes it if there was none. */
  function restore(slug, record) {
    return navigator.locks.request("lch-history", async () => {
      const history = await read();
      if (record) history[slug] = record;
      else delete history[slug];
      await chrome.storage.local.set({ [KEY]: history });
      return history;
    });
  }

  /** Also removes the "solved" marks kept with each problem's hints, so nothing is left behind. */
  const clear = () =>
    navigator.locks.request("lch-history", async () => {
      const everything = await chrome.storage.local.get(null);
      const problems = Object.entries(everything).filter(([key]) => key.startsWith("p:"));
      await chrome.storage.local.set(Object.fromEntries(problems.map(([key, { solved, checked, counted, ...rest }]) => [key, rest])));
      await chrome.storage.local.remove(KEY);
    });

  return { sameDay, isDue, noteCheck, denyMistake, noteSolution, noteSolved, weakSpots, warning, reviews, weeks, lastTime, summary, read, edit, restore, clear };
})();
