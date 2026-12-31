/** Draws the floating card from a state object. It holds no product logic. */
LCH.createCard = (actions) => {
  const { h, icon, rich } = LCH.dom;
  const TOP_BAR = 52; // LeetCode's Run and Submit buttons end at 40px. Stay clear of them.
  const MARGIN = 16;
  const STAGE = { nudge: "Nudge", approach: "Approach", strategy: "Strategy", detail: "Detail" };

  const host = h("div", { id: "lch-host" });
  const root = host.attachShadow({ mode: "closed" });
  const announcer = h("div", { class: "sr-only", role: "status", "aria-live": "polite" });
  const shell = h("div", { class: "shell" });
  root.append(h("link", { rel: "stylesheet", href: chrome.runtime.getURL("card.css") }), announcer, shell);
  // Stop LeetCode's single-key shortcuts from firing while someone uses the card.
  host.addEventListener("keydown", (e) => e.stopPropagation());
  host.addEventListener("keyup", (e) => e.stopPropagation());

  // Every change redraws the card from scratch, so motion goes only on parts that are new.
  // If a redraw lands halfway through, the motion carries on from where it was.
  const MOTION_MS = 500;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let shownBefore = new Map(); // What the last draw showed, and when each part first appeared.
  let showing = new Map();

  function fresh(key, name, animate) {
    const started = shownBefore.get(key) ?? (animate ? performance.now() : -Infinity);
    showing.set(key, started);
    const age = performance.now() - started;
    return age < MOTION_MS ? { class: name, style: `--age:${-Math.round(age)}ms` } : { class: "" };
  }

  let position = null; // { x, y } once moved by the user, otherwise the default corner.
  let drag = null;

  function place() {
    const { offsetWidth: w, offsetHeight: ht } = shell;
    const { clientWidth, clientHeight } = document.documentElement; // Leaves out scrollbars.
    const maxX = Math.max(MARGIN, clientWidth - w - MARGIN);
    const maxY = Math.max(TOP_BAR, clientHeight - ht - MARGIN);
    const x = position ? Math.min(maxX, Math.max(MARGIN, position.x)) : maxX;
    const y = position ? Math.min(maxY, Math.max(TOP_BAR, position.y)) : Math.max(TOP_BAR, clientHeight - ht - 64);
    // The card grows out of the corner where the button was.
    shell.style.setProperty("--corner", `${x + w / 2 > clientWidth / 2 ? "100%" : "0%"} ${y + ht / 2 > clientHeight / 2 ? "100%" : "0%"}`);
    shell.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }

  shell.addEventListener("pointerdown", (e) => {
    const handle = e.target.closest("[data-drag]");
    if (!handle || e.button !== 0 || (e.target.closest("button") && !handle.matches("button"))) return;
    const box = shell.getBoundingClientRect();
    drag = { dx: e.clientX - box.left, dy: e.clientY - box.top, x: e.clientX, y: e.clientY, moved: false };
  });
  window.addEventListener("pointermove", (e) => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return;
    drag.moved = true;
    shell.classList.add("dragging");
    position = { x: e.clientX - drag.dx, y: e.clientY - drag.dy };
    place();
  });
  window.addEventListener("pointerup", () => {
    if (drag?.moved) {
      const box = shell.getBoundingClientRect();
      position = { x: box.left, y: box.top };
      actions.moved(position);
      // The click that ends a drag should not also press the pill.
      shell.addEventListener("click", (e) => e.stopPropagation(), { capture: true, once: true });
      setTimeout(() => shell.classList.remove("dragging"));
    }
    drag = null;
  });
  window.addEventListener("resize", place);
  new ResizeObserver(place).observe(shell);
  shell.addEventListener("keydown", (e) => e.key === "Escape" && actions.minimise());

  const button = (label, onclick, props = {}) => h("button", { type: "button", onclick, "data-key": label, ...props }, label);
  const link = (label, onclick, props = {}) => button(label, onclick, { class: "link", ...props });

  function errorBox(error, retry) {
    return h("div", { class: "note error", role: "alert" }, h("p", {}, error.message), retry && h("div", { class: "row" }, button("Try again", retry, { class: "small" })));
  }

  function intro() {
    return [
      h("div", { class: "body" },
        h("h2", {}, "Get unstuck without seeing the answer"),
        h("p", {}, "Open one hint at a time, or check your own code for a nudge. The more you use it, the better it knows where you slip."),
        h("h3", {}, "What gets sent"),
        h("ul", {},
          h("li", {}, "The problem you have open, so we can find its hints."),
          h("li", {}, "The code in your editor, only when you press Check my code. It goes to our server and Google's Gemini AI for review, and we do not store it."),
          h("li", {}, "Anonymous counts, such as hints opened and whether the card is in use. No name, email or LeetCode account.")),
        h("p", {}, "Your mistakes and review dates are remembered on this device only."),
        h("p", { class: "muted" }, "Hints are written by AI and can be wrong. ", h("a", { href: "https://leetcodehints.vercel.app/privacy", target: "_blank", rel: "noreferrer" }, "Privacy policy"))),
      h("div", { class: "footer" }, button("Start using hints", actions.accept, { class: "primary" })),
    ];
  }

  function hintRow(s, hint, i) {
    if (i >= s.shown) {
      return h("li", { class: "step locked" }, h("span", { class: "num" }, String(i + 1)), h("span", {}, STAGE[hint.stage]));
    }
    const open = s.deeper.includes(i);
    const rated = s.rated[i];
    const rate = (up) =>
      h("button", { type: "button", class: `icon${rated === up ? " on" : ""}`, "data-key": `rate-${i}-${up}`, "aria-pressed": String(rated === up), "aria-label": up ? "This hint helped" : "This hint did not help", title: up ? "This hint helped" : "This hint did not help", onclick: () => actions.rate(i, up) }, icon(up ? "up" : "down"));
    return h("li", { class: "step", "data-step": i },
      h("span", { class: "num" }, String(i + 1)),
      h("div", fresh(`hint-${i}`, "grow", shownBefore.has("hints")), h("div", {},
        h("div", { class: "stage" }, STAGE[hint.stage]),
        h("p", {}, rich(hint.text)),
        open && h("div", fresh(`deeper-${i}`, "grow", shownBefore.has(`hint-${i}`)), h("p", { class: "deeper" }, rich(hint.deeper))),
        h("div", { class: "row tools" }, link(open ? "Show less" : "Go deeper", () => actions.deeper(i), { "data-key": `deeper-${i}`, "aria-expanded": String(open) }), h("span", { class: "spacer" }), rate(true), rate(false)))));
  }

  const RESULT = { looks_correct: ["good", "This looks correct"], on_track: ["good", "On the right track"], bug: ["warn", "Something is off"], wrong_approach: ["warn", "Rethink the approach"], not_started: ["plain", "Nothing to check yet"] };

  function checkResult(s) {
    if (s.checking) return h("div", { class: "note", role: "status" }, h("p", {}, h("span", { class: "shine" }, "Reading your code…")));
    if (s.checkError?.code === "limit_check") {
      return h("div", { class: "note" },
        h("p", {}, s.checkError.message, " They reset at midnight UTC. Hints still work."),
        s.interested ? h("p", { class: "muted" }, "Thanks, noted.") : h("div", { class: "row" }, h("span", { class: "muted" }, "Want more checks in a Pro version?"), button("I'm interested", actions.interested, { class: "small" })));
    }
    if (s.checkError) return errorBox(s.checkError, actions.check);
    if (!s.check) return null;
    const [tone, title] = RESULT[s.check.status] || RESULT.bug;
    const { mistakeLabel, line } = s.check;
    const where = mistakeLabel ? [h("span", { class: "stamp" }, mistakeLabel), line && ` line ${line}`] : line && `Line ${line}`;
    const arrive = fresh("result", "arrive", shownBefore.has("hints"));
    return h("div", { ...arrive, class: `note ${tone} ${arrive.class}` },
      h("div", { class: "note-title" }, title),
      where && h("div", { class: "row where" }, h("span", {}, where), s.check.mistakeLabel && link("That's not it", actions.deny, { "data-key": "deny", title: "Wrong mistake type? Leave it out of your patterns." })),
      s.denied && h("div", { class: "where", role: "status" }, "Thanks. This will not count as one of your patterns."),
      h("p", {}, rich(s.check.nudge)));
  }

  const day = (time) => new Date(time).toLocaleDateString(undefined, { day: "numeric", month: "long" });
  const hintsUsed = (n) => (n === 0 ? "no hints" : n === 1 ? "1 hint" : `${n} hints`);
  const lastTime = (last) => (last.saw ? "opened the solution" : `used ${hintsUsed(last.hints)}`);

  /** What we know before they start: how it went last time, and a trap they tend to fall into. */
  function before(s) {
    if (s.solvedAt) return null;
    const { last, warning } = s;
    if (!last && !warning) return null;
    return h("div", { class: "note" },
      last && h("p", {}, last.solved ? `You solved this on ${day(last.at)} and ${lastTime(last)}. ${last.saw || last.hints ? "See if you can do it with less help." : "See if it still comes easily."}` : `You opened the solution on ${day(last.at)}. Now try it from memory.`),
      warning && h("p", {}, h("strong", {}, `Watch for: ${warning.label.toLowerCase()}. `), `It caught you in ${warning.count} of your last ${warning.of} checked problems, and it is a common trap here too.`));
  }

  function solved(s) {
    if (s.solvedAt) {
      const arrive = fresh("solved", "arrive", shownBefore.has("hints"));
      return h("div", { ...arrive, class: `note good solved ${arrive.class}` },
        h("div", { class: "note-title row" }, icon("check"), "Solved"),
        h("p", {}, `You ${lastTime(s.solvedWith)}. We will bring it back on ${day(s.reviewAt)}.`),
        s.canUndo && h("div", { class: "row" }, link("Undo", actions.undoSolved)));
    }
    if (!s.shown && !s.check && !s.solution) return null;
    return h("div", { class: "row" }, h("span", { class: "muted" }, "Got it accepted?"), link("Mark as solved", actions.markSolved));
  }

  function solution(s) {
    if (s.solving) return h("div", { class: "note", role: "status" }, h("p", {}, h("span", { class: "shine" }, "Getting the solution…")));
    if (s.solutionError) return errorBox(s.solutionError, actions.showSolution);
    if (s.solution) {
      const arrive = fresh("solution", "arrive", shownBefore.has("hints"));
      return h("div", { ...arrive, class: `solution ${arrive.class}` },
        h("div", { class: "row" }, h("span", { class: "stage" }, "Solution"), h("span", { class: "muted" }, `${s.pack.complexity.time} time, ${s.pack.complexity.space} space`), h("span", { class: "spacer" }), button(s.copied ? "Copied" : "Copy", actions.copy, { class: "small", "data-key": "copy" })),
        h("pre", { tabindex: "0", "aria-label": "Solution code" }, h("code", {}, s.solution)));
    }
    if (s.confirming) {
      return h("div", { class: "note" },
        h("p", {}, "See the full solution? You will remember more if you check your own code first."),
        h("div", { class: "row" }, button("Show solution", actions.showSolution, { class: "small" }), button("Keep trying", actions.cancelSolution, { class: "small" })));
    }
    return null;
  }

  function loading(s) {
    return h("div", { class: "body", "aria-busy": "true" },
      h("div", { class: "bone", style: "width:35%" }), h("div", { class: "bone" }), h("div", { class: "bone", style: "width:80%" }),
      s.slow && h("p", { class: "muted", role: "status" }, "You are the first to open this problem, so its hints are being written now. This can take up to 20 seconds."));
  }

  function main(s) {
    if (s.packError) return [h("div", { class: "body" }, errorBox(s.packError, s.packError.code === "reload" ? null : actions.load))];
    if (!s.pack) return [loading(s)];
    showing.set("hints", 0);
    const total = s.pack.hints.length;
    const more = s.shown < total;
    const next = more && button(s.shown === 0 ? "Show first hint" : "Next hint", actions.next, { class: s.shown === 0 ? "primary" : "", "data-key": "next" });
    return [
      h("div", { class: "body" },
        before(s),
        h("ol", { class: "steps" }, s.pack.hints.map((hint, i) => hintRow(s, hint, i))),
        checkResult(s),
        solution(s),
        solved(s)),
      h("div", { class: "footer" },
        h("div", { class: "row fill" }, next, button("Check my code", actions.check, { class: s.shown > 0 ? "primary" : "", disabled: s.checking, "data-key": "check" })),
        h("div", { class: "row" },
          h("span", { class: "muted" }, s.checksLeft === null ? "" : `${s.checksLeft} ${s.checksLeft === 1 ? "check" : "checks"} left today`),
          h("span", { class: "spacer" }),
          s.shown > 0 && link("Start over", actions.reset),
          !s.solution && !s.confirming && !s.solving && link("Show solution", actions.askSolution, { "data-key": "ask-solution" }))),
    ];
  }

  const problemLink = (problem) => h("a", { href: `/problems/${problem.slug}/` }, problem.title);

  function erase(s) {
    if (s.clearing) {
      return h("div", { class: "note" },
        h("p", {}, "Delete your mistakes, solved problems and review dates here, and your activity counts on our server? This cannot be undone."),
        h("div", { class: "row" }, button("Delete history", actions.clearHistory, { class: "small" }), button("Keep it", actions.cancelClear, { class: "small" })));
    }
    return [
      s.eraseFailed && h("p", { class: "soft", role: "alert" }, s.eraseFailed),
      h("div", { class: "row" }, h("span", { class: "muted" }, "Kept on this device only."), h("span", { class: "spacer" }), link("Delete history", actions.askClear, { "data-key": "ask-clear" })),
    ];
  }

  function patterns(s) {
    const p = s.patterns;
    if (!p) return h("div", { class: "body", "aria-busy": "true" }, h("div", { class: "bone" }));
    if (p.empty) {
      return h("div", { class: "body" },
        h("h2", {}, "No patterns yet"),
        h("p", { class: "soft" }, "Check your code on three problems and this page will show the mistakes you repeat, with a habit to fix each one. Problems you solve come back here for review."),
        h("div", { class: "row" }, button("Back to this problem", () => actions.tab("problem"))),
        erase(s));
    }
    const most = Math.max(1, ...p.weeks.map((w) => w.average));
    return h("div", { class: "body wide" },
      h("section", {},
        h("h2", {}, "Mistakes you repeat"),
        p.missing > 0 && h("p", { class: "soft" }, `Check your code on ${p.missing} more ${p.missing === 1 ? "problem" : "problems"} to see your first pattern.`),
        !p.missing && !p.weak.length && h("p", { class: "soft" }, `No mistake shows up twice in your last ${p.checked} checked problems.`),
        p.weak.length > 0 && h("ol", { class: "weak" }, p.weak.slice(0, 4).map((spot) =>
          h("li", {},
            h("div", { class: "row" }, h("strong", {}, spot.label), h("span", { class: "spacer" }), h("span", { class: "muted" }, `${spot.count} of ${spot.of} problems`)),
            h("p", {}, spot.tip),
            h("p", { class: "muted" }, "Seen in ", spot.problems.slice(0, 3).flatMap((problem, i) => [i ? ", " : "", problemLink(problem)])))))),
      h("section", {},
        h("h2", {}, "To review today"),
        p.reviews.due.length > 0 && h("ul", { class: "reviews" }, p.reviews.due.slice(0, 8).map((r) => h("li", {}, problemLink(r), h("span", { class: "muted" }, `Last time you ${lastTime(r.last)}`)))),
        !p.reviews.due.length && h("p", { class: "soft" }, p.reviews.next ? ["Nothing today. Next is ", problemLink(p.reviews.next), ` on ${day(p.reviews.next.due)}.`] : "Nothing yet. Problems you solve come back when you are likely to have forgotten them.")),
      p.weeks.length > 0 && h("section", {},
        h("h2", {}, "Hints needed per problem"),
        h("table", fresh("weeks", "bars", shownBefore.has("tabs")), h("tbody", {}, p.weeks.map((w, i) =>
          h("tr", { style: `--i:${i}` },
            h("th", { scope: "row" }, `Week of ${new Date(w.week).toLocaleDateString(undefined, { day: "numeric", month: "short" })}`),
            h("td", { class: "bar" }, h("span", { style: `width:${Math.max(2, (w.average / most) * 100)}%` })),
            h("td", {}, String(w.average)))))),
        h("p", { class: "muted" }, "Opening the solution counts as using every hint.")),
      erase(s));
  }

  function tabs(s) {
    const due = s.patterns?.reviews.due.length || 0;
    showing.set("tabs", 0);
    const choose = (name) => (e) => {
      byPointer = e.detail > 0;
      actions.tab(name);
    };
    const tab = (name, label) => button(label, choose(name), { class: "tab", "data-key": `tab-${name}`, "aria-current": s.tab === name ? "true" : null });
    return h("nav", { "aria-label": "Hints card" }, tab("problem", "This problem"), tab("patterns", due ? `Your patterns, ${due} to review` : "Your patterns"));
  }

  function card(s) {
    const difficulty = s.problem?.difficulty;
    const open = fresh("card", "open", shownBefore.has("pill") || shownBefore.has("closed"));
    return h("section", { ...open, class: `card ${open.class}`, role: "complementary", "aria-label": "LeetCode hints" },
      h("header", { "data-drag": true },
        h("div", { class: "title" }, s.problem?.title || "LeetCode Hints"),
        difficulty && difficulty !== "Unknown" && h("span", { class: `level ${difficulty.toLowerCase()}` }, difficulty),
        h("span", { class: "spacer" }),
        h("button", { type: "button", class: "icon", "aria-label": "Minimise", title: "Minimise (Esc)", "data-key": "minimise", onclick: actions.minimise }, icon("minimise")),
        h("button", { type: "button", class: "icon", "aria-label": "Close", title: "Close", "data-key": "close", onclick: actions.close }, icon("close"))),
      s.accepted ? [tabs(s), s.tab === "patterns" ? patterns(s) : main(s)].flat() : intro());
  }

  function pill(s) {
    const progress = s.pack && s.shown ? `Hints ${s.shown}/${s.pack.hints.length}` : "Hints";
    const pop = fresh("pill", "pop", shownBefore.has("card"));
    return h("button", { ...pop, type: "button", class: `pill ${pop.class}`, "data-drag": true, "data-key": "pill", "aria-label": "Open hints", onclick: actions.open }, progress);
  }

  let drawnTab = null;
  let byPointer = false;
  let slide = null; // Where the line under the tabs is coming from.

  /** The line under the tabs slides across after a click. From the keyboard it simply moves. */
  function slideTab(from, changed) {
    if (changed) slide = from && byPointer && !calm.matches ? { ...from, at: performance.now() } : null;
    const current = root.querySelector(".tab[aria-current]");
    const age = slide ? performance.now() - slide.at : Infinity;
    if (!current || age > 200) return;
    const start = `translateX(${slide.left - current.offsetLeft}px) scaleX(${slide.width / current.offsetWidth})`;
    current.animate([{ transform: start }, { transform: "none" }], { duration: 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::after" }).currentTime = age;
  }

  function draw(s) {
    const tab = root.querySelector(".tab[aria-current]");
    const from = tab && { left: tab.offsetLeft, width: tab.offsetWidth };
    const changed = drawnTab !== s.tab;
    const scroll = drawnTab === s.tab ? root.querySelector(".body")?.scrollTop || 0 : 0;
    drawnTab = s.tab;
    const focused = root.activeElement?.dataset?.key;
    host.hidden = s.view === "closed";
    host.dataset.theme = s.dark ? "dark" : "light";
    if (s.view === "closed") showing.set("closed", 0);
    shell.replaceChildren(...(s.view === "closed" ? [] : [s.view === "card" ? card(s) : pill(s)]));
    [shownBefore, showing] = [showing, new Map()];
    slideTab(from, changed);
    const body = root.querySelector(".body");
    if (body) body.scrollTop = scroll;
    if (focused) {
      const again = [...root.querySelectorAll("[data-key]")].find((el) => el.dataset.key === focused);
      (again || root.querySelector(".footer button.primary, .footer button"))?.focus({ preventScroll: true });
    }
    place();
  }

  function reveal(selector) {
    const go = () => [...root.querySelectorAll(selector)].at(-1)?.scrollIntoView({ block: "nearest", behavior: calm.matches ? "auto" : "smooth" });
    requestAnimationFrame(go);
    if (!calm.matches) setTimeout(go, 280); // New parts reach their full height by then.
  }

  document.body.append(host);
  return {
    draw,
    reveal,
    announce: (text) => (announcer.textContent = text),
    setPosition: (value) => ((position = value), place()),
    destroy: () => host.remove(),
    root, // The shadow root is closed, so only our own scripts and tests can reach it.
  };
};
