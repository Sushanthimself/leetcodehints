/** Product logic: which problem is open, what has been revealed, what to save. */
(() => {
  document.getElementById("lch-host")?.remove(); // Left behind when the extension is reloaded.
  const { page, api, memory } = LCH;
  const PACK_DAYS = 7;
  const ERASE_FAILED = "Your history on this device is deleted, but we could not reach the server to delete your activity counts. Try again.";
  const freshProblem = () => ({
    problem: null, pack: null, packError: null, slow: false, shown: 0, deeper: [], rated: {},
    check: null, checkError: null, checking: false,
    solution: null, solutionError: null, solving: false, confirming: false, copied: false,
    tab: "problem", clearing: false, eraseFailed: false, denied: false, canUndo: false,
  });

  const state = { view: "pill", accepted: false, dark: page.isDark(), checksLeft: null, interested: false, ...freshProblem() };
  let slug = null;
  let saved = {}; // This problem's hints and progress in the current attempt.
  let history = {}; // Mistakes, solves and review dates for every problem. See memory.js.
  let undo = null;

  const read = async (key) => (await chrome.storage.local.get(key))[key];
  const write = (key, value) => chrome.storage.local.set({ [key]: value }).catch(() => {});
  const remember = (changes) => {
    saved = { ...saved, ...changes };
    write(`p:${slug}`, saved);
  };
  const update = (changes) => {
    Object.assign(state, changes);
    card.draw(state);
  };
  /** Ignores answers that arrive after the user has moved to another problem. */
  const guard = (changes, forSlug) => forSlug === slug && update(changes);

  /** Everything the card shows that comes from the memory. */
  function recall() {
    const now = Date.now();
    const record = history[slug];
    const last = memory.lastTime(record);
    return {
      patterns: memory.summary(history, now),
      last: last && !memory.sameDay(last.at, now) ? last : null,
      warning: state.pack ? memory.warning(history, slug, state.pack.mistakeTypes) : null,
      solvedAt: saved.solved && record?.solves.length ? saved.solved : null,
      solvedWith: last,
      reviewAt: record?.due,
    };
  }

  /** Saves a change to the memory. Returns false if the extension was reloaded and cannot save. */
  async function learn(save) {
    try {
      history = await save();
    } catch {
      return false;
    }
    update(recall());
    return true;
  }

  /** Reads the memory again, because another tab may have changed it, and starts a new attempt if one is due. */
  async function refresh() {
    const wanted = slug;
    const latest = await memory.read().catch(() => history);
    if (wanted !== slug) return;
    history = latest;
    const now = Date.now();
    const finished = saved.solved ? !memory.sameDay(saved.solved, now) : saved.sawSolution && memory.isDue(history[slug], now);
    if (finished) {
      // Old hints are hidden, so coming back to a problem is a real test.
      remember({ shown: 0, deeper: [], used: 0, sawSolution: false, checked: false, solved: null });
      update({ shown: 0, deeper: [], check: null, checkError: null, solution: null, solutionError: null, confirming: false, canUndo: false });
    }
    update(recall());
  }

  async function setView(view) {
    update({ view });
    write("view", view);
    if (view !== "card" || !state.accepted) return; // Nothing is sent before the notice is accepted.
    await refresh();
    load();
    api.heartbeat();
  }

  async function load() {
    if (!state.accepted || !slug || state.pack || state.loading) return;
    const wanted = slug;
    update({ loading: true, packError: null, slow: false });
    const timer = setTimeout(() => guard({ slow: true }, wanted), 3000);
    try {
      const problem = await page.readProblem(wanted);
      if (wanted !== slug) return;
      if (!problem) throw Object.assign(new Error("We could not read this problem. Open the Description tab and try again."), { code: "unreadable" });
      guard({ problem }, wanted);

      const fresh = saved.pack && Date.now() - saved.packAt < PACK_DAYS * 86400000;
      const result = fresh ? { pack: saved.pack } : await api.call("pack", { slug: wanted, title: problem.title, difficulty: problem.difficulty, content: problem.content, source: problem.source });
      if (wanted !== slug) return;
      if (!fresh) remember({ pack: result.pack, packAt: Date.now() });
      update({ pack: result.pack, checksLeft: result.checksLeft ?? state.checksLeft, shown: Math.min(saved.shown || 0, result.pack.hints.length), deeper: saved.deeper || [], rated: saved.rated || {} });
      update(recall());
    } catch (err) {
      guard({ packError: err }, wanted);
    } finally {
      clearTimeout(timer);
      guard({ loading: false, slow: false }, wanted);
    }
  }

  async function openProblem(next) {
    slug = next;
    submit = null;
    undo = null;
    const stored = (await read(`p:${next}`)) || {};
    if (slug !== next) return;
    saved = stored;
    update({ ...freshProblem(), loading: false });
    await refresh();
    if (slug !== next) return;
    if (state.view === "card") load();
  }

  /** If the server no longer has this pack, fetch it again once and repeat the request. */
  async function callWithPack(path, body) {
    const wanted = slug;
    const send = () => api.call(path, { slug: wanted, hash: state.pack.hash, ...body });
    try {
      return await send();
    } catch (err) {
      if (err.code !== "pack_missing" || wanted !== slug) throw err;
      const { title, difficulty, content, source } = state.problem;
      const { pack } = await api.call("pack", { slug: wanted, title, difficulty, content, source });
      if (wanted !== slug) throw err;
      remember({ pack, packAt: Date.now() });
      state.pack = pack;
      return send();
    }
  }

  const actions = {
    open: () => setView("card"),
    minimise: () => setView("pill"),
    close: () => setView("closed"),
    moved: (position) => write("position", position),
    load,

    accept() {
      write("accepted", true);
      update({ accepted: true });
      load();
      api.heartbeat();
    },

    next() {
      const shown = Math.min(state.shown + 1, state.pack.hints.length);
      if (shown > (saved.most || 0)) {
        api.track({ type: "hint", first: !saved.most });
        remember({ most: shown });
      }
      remember({ shown, used: Math.max(shown, saved.used || 0) });
      update({ shown });
      card.announce(`Hint ${shown}: ${state.pack.hints[shown - 1].text}`);
      card.reveal(".step:not(.locked)");
    },

    deeper(i) {
      const open = state.deeper.includes(i);
      const deeper = open ? state.deeper.filter((x) => x !== i) : [...state.deeper, i];
      remember({ deeper });
      update({ deeper });
      if (!open) card.announce(state.pack.hints[i].deeper);
    },

    rate(i, up) {
      if (state.rated[i] === up) return;
      const rated = { ...state.rated, [i]: up };
      remember({ rated });
      update({ rated });
      api.track({ type: "rate", slug, hash: state.pack.hash, hint: i + 1, up });
    },

    async check() {
      if (state.checking) return;
      const wanted = slug;
      const { problem } = state;
      update({ checking: true, check: null, checkError: null, denied: false });
      card.reveal(".note");
      try {
        const editor = await page.readEditor();
        if (!editor) throw new Error("We could not read your code. Click inside the editor and try again.");
        if (!editor.language) throw new Error("This language is not supported yet.");
        const { checksLeft, ...check } = await callWithPack("check", { language: editor.language, code: editor.code, starter: state.problem.starters[editor.language] || "" });
        // They already told us this label is wrong here, so do not repeat it.
        if (history[wanted]?.denied.includes(check.mistakeType) && saved.checked) Object.assign(check, { mistakeType: null, mistakeLabel: null });
        guard({ check, checksLeft }, wanted);
        if (check.status !== "not_started") api.track({ type: "check", labelled: Boolean(check.mistakeType) });
        if (check.status === "not_started" || wanted !== slug) return;
        card.announce(check.nudge);
        const firstThisRound = !saved.checked;
        remember({ checked: true });
        await learn(() => memory.edit(wanted, problem, (record) => memory.noteCheck(record, { type: check.mistakeType, label: check.mistakeLabel, tip: check.mistakeTip, firstThisRound, now: Date.now() })));
      } catch (err) {
        guard({ checkError: err, ...(err.code === "limit_check" ? { checksLeft: 0 } : {}) }, wanted);
      } finally {
        guard({ checking: false }, wanted);
        card.reveal(".note");
      }
    },

    async deny() {
      const type = state.check?.mistakeType;
      if (!type) return;
      update({ check: { ...state.check, mistakeType: null, mistakeLabel: null }, denied: true });
      card.announce("Thanks. This will not count as one of your patterns.");
      api.track({ type: "mislabel" });
      const wanted = slug;
      await learn(() => memory.edit(wanted, null, (record) => memory.denyMistake(record, type)));
    },

    markSolved: () => recordSolved(),

    async undoSolved() {
      if (!undo || undo.slug !== slug) return;
      const { record } = undo;
      const wanted = slug;
      undo = null;
      remember({ solved: null });
      update({ canUndo: false });
      await learn(() => memory.restore(wanted, record));
      card.announce("Undone. This problem is not marked as solved.");
    },

    async tab(name) {
      update({ tab: name, clearing: false, eraseFailed: false });
      if (name === "patterns") await refresh();
    },

    askClear() {
      update({ clearing: true, eraseFailed: false });
      card.reveal(".note");
    },
    cancelClear: () => update({ clearing: false }),

    async clearHistory() {
      const wanted = slug;
      undo = null;
      const cleared = await learn(async () => {
        await memory.clear();
        return {};
      });
      if (!cleared || wanted !== slug) return;
      const { solved, checked, counted, ...rest } = saved;
      saved = rest;
      update({ clearing: false, canUndo: false, ...recall() });
      const erased = await api.forget().then(() => true, () => false);
      guard({ eraseFailed: erased ? false : ERASE_FAILED }, wanted);
      card.announce(erased ? "Your history was deleted." : ERASE_FAILED);
    },

    askSolution() {
      update({ confirming: true });
      card.reveal(".note");
    },
    cancelSolution: () => update({ confirming: false }),

    async showSolution() {
      const wanted = slug;
      const { problem } = state;
      update({ confirming: false, solving: true, solutionError: null });
      try {
        const language = (await page.readEditor())?.language || "python3";
        const { code } = await callWithPack("solution", { language, starter: state.problem.starters[language] || "" });
        guard({ solution: code }, wanted);
        api.track({ type: "solution" });
        if (wanted !== slug) return;
        const first = !saved.sawSolution && !saved.solved; // Looking after solving is just comparing notes.
        if (!saved.solved) remember({ sawSolution: true });
        if (first) await learn(() => memory.edit(wanted, problem, (record) => memory.noteSolution(record, Date.now())));
      } catch (err) {
        guard({ solutionError: err }, wanted);
      } finally {
        guard({ solving: false }, wanted);
        card.reveal(".solution");
      }
    },

    async copy() {
      await navigator.clipboard.writeText(state.solution);
      update({ copied: true });
      setTimeout(() => update({ copied: false }), 1500);
    },

    reset() {
      remember({ shown: 0, deeper: [] });
      update({ shown: 0, deeper: [], check: null, checkError: null, solution: null, solutionError: null, confirming: false });
    },

    interested() {
      write("interested", true);
      update({ interested: true });
      api.track({ type: "interested" });
    },
  };

  const card = LCH.createCard(actions);
  LCH.card = card;

  async function recordSolved() {
    const wanted = slug;
    const now = Date.now();
    if (saved.solved && memory.sameDay(saved.solved, now)) return;
    const help = { hints: saved.used || 0, saw: Boolean(saved.sawSolution), total: saved.pack?.hints.length || 0, now };
    remember({ solved: now });
    let before;
    let first;
    const kept = await learn(() =>
      memory.edit(wanted, state.problem, (record, stored) => {
        before = stored;
        first = record.solves[0];
        return memory.noteSolved(record, help);
      }));
    if (!kept) return;
    // Each problem counts once in the totals, even after an undo.
    const counted = saved.counted || [];
    const count = (type, event) => {
      if (counted.includes(type) || wanted !== slug) return;
      api.track({ type, ...event });
      remember({ counted: [...(saved.counted || []), type] });
    };
    if (saved.most) count("solved");
    if (first) count("resolve", { firstHints: first.help, secondHints: help.saw ? help.total : help.hints });
    if (wanted !== slug) return;
    undo = { slug: wanted, record: before };
    update({ canUndo: true });
    card.announce("Marked as solved.");
    card.reveal(".solved");
  }

  // LeetCode shows "Accepted" for old submissions too, so a solve counts only
  // when the result changes to Accepted after a submit made just now.
  const accepted = () => document.querySelector('[data-e2e-locator="submission-result"]')?.textContent.trim() === "Accepted";
  let submit = null;

  function noteSubmit() {
    if (!state.accepted) return;
    submit = { at: Date.now(), old: accepted() };
    const mine = submit;
    const timer = setInterval(() => {
      if (submit !== mine || Date.now() - mine.at > 90000) return clearInterval(timer);
      if (!accepted()) mine.old = false;
      else if (!mine.old) {
        submit = null;
        recordSolved();
      }
    }, 200);
  }
  document.addEventListener("click", (e) => e.target.closest?.('[data-e2e-locator="console-submit-button"]') && noteSubmit(), true);
  document.addEventListener("keydown", (e) => e.key === "Enter" && (e.ctrlKey || e.metaKey) && noteSubmit(), true);

  // LeetCode changes pages without reloading. Compare the problem, not the whole
  // address, so opening Solutions or Submissions keeps the hints.
  setInterval(() => {
    const next = page.slug();
    if (next && next !== slug) openProblem(next);
    if (page.isDark() !== state.dark) update({ dark: page.isDark() });
  }, 1000);

  setInterval(() => {
    if (state.accepted && state.view === "card" && !document.hidden) api.heartbeat();
  }, 120000);

  // Coming back to a tab the next day should show today's reviews.
  document.addEventListener("visibilitychange", () => !document.hidden && slug && state.accepted && refresh());

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === "toggle") setView(state.view === "card" ? "closed" : "card");
  });

  (async () => {
    const stored = await chrome.storage.local.get(["view", "accepted", "interested", "position"]);
    if (stored.position) card.setPosition(stored.position);
    Object.assign(state, { view: stored.view || "pill", accepted: Boolean(stored.accepted), interested: Boolean(stored.interested) });
    await openProblem(page.slug());
  })();
})();
