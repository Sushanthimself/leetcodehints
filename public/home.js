/** Home page: live numbers, and motion that follows the scroll. Without this file the page is complete and still. */
(() => {
  const root = document.documentElement;
  const $ = (id) => document.getElementById(id);
  const allowed = matchMedia("(prefers-reduced-motion: no-preference)");

  /* ---------- Rolling digits. Screen readers get the plain number. ---------- */

  function roll(el, value) {
    const text = value.toLocaleString();
    const digits = el.querySelectorAll(".digit");
    if (el.dataset.length !== String(text.length)) {
      const plain = document.createElement("span");
      plain.className = "sr-only";
      const columns = document.createElement("span");
      columns.ariaHidden = "true";
      columns.className = "columns";
      for (const char of text) {
        const column = document.createElement("span");
        if (/\d/.test(char)) {
          column.className = "digit";
          const strip = document.createElement("span");
          strip.textContent = "0123456789";
          column.append(strip);
        } else column.textContent = char;
        columns.append(column);
      }
      el.replaceChildren(plain, columns);
      el.dataset.length = text.length;
      void el.offsetHeight; // Start from zero, so the digits have somewhere to roll from.
      return roll(el, value);
    }
    el.firstChild.textContent = text;
    text.replace(/\D/g, "").split("").forEach((n, i) => digits[i].style.setProperty("--digit", n));
  }

  /* ---------- Usage numbers ---------- */

  const TILES = [["live", "Using it right now", "live"], ["users", "Users so far"], ["weekly", "Active this week"], ["hints", "Hints opened"], ["checks", "Code checks"]];
  const tiles = new Map();
  let stats = {};
  let inView = false;

  function tile(key, label, className) {
    const [box, dt, dd] = ["div", "dt", "dd"].map((tag) => document.createElement(tag));
    if (className) box.className = className;
    dt.textContent = label;
    box.append(dt, dd);
    tiles.set(key, { box, dd });
    return tiles.get(key);
  }

  function showStats() {
    const shown = TILES.filter(([key]) => stats[key] > 0);
    const boxes = shown.map(([key, label, className]) => (tiles.get(key) || tile(key, label, className)).box);
    if (boxes.length !== $("tiles").children.length || boxes.some((box, i) => box !== $("tiles").children[i])) $("tiles").replaceChildren(...boxes);
    $("stats").hidden = !shown.length;
    if (inView) for (const [key] of shown) roll(tiles.get(key).dd, stats[key]);
    else for (const [key] of shown) if (!tiles.get(key).dd.dataset.length) tiles.get(key).dd.textContent = stats[key].toLocaleString();
  }

  async function refresh() {
    try {
      stats = await (await fetch("/api/stats")).json();
      showStats();
    } catch {
      // The page works without numbers.
    }
  }
  refresh();
  setInterval(() => document.hidden || refresh(), 60000);
  new IntersectionObserver(([entry], observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    inView = true;
    showStats();
  }).observe($("stats"));

  /* ---------- The stack. Cards pin with CSS; this only adds depth, the marks and the count. ---------- */

  const slots = [...$("stack").children];
  const clamp = (n) => Math.min(1, Math.max(0, n));
  let queued = false;

  function arrange() {
    queued = false;
    const tops = slots.map((slot) => slot.getBoundingClientRect().top);
    const height = slots[0].offsetHeight;
    // How far each card has slid over the one before it, from 0 to 1.
    const cover = slots.map((slot, i) => (i ? clamp(1 - (tops[i] - tops[i - 1] - parseFloat(getComputedStyle(slot).getPropertyValue("--step"))) / height) : 0));
    slots.forEach((slot, i) => {
      slot.style.setProperty("--depth", cover.slice(i + 1).reduce((a, b) => a + b, 0).toFixed(3));
      if (tops[i] < innerHeight * 0.62) slot.classList.add("seen");
    });
    count(tops.slice(0, 3).filter((top) => top < innerHeight * 0.62).length);
  }
  function count(n) {
    roll($("tally"), n);
    $("tally-noun").textContent = n === 1 ? "problem" : "problems";
  }
  const queue = () => {
    if (queued || !allowed.matches) return;
    queued = true;
    requestAnimationFrame(arrange);
  };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);

  /* ---------- The demo plays once. Replay is there for anyone who missed it. ---------- */

  $("replay").addEventListener("click", () => {
    $("demo").classList.remove("play");
    void $("demo").offsetHeight;
    $("demo").classList.add("play");
  });

  function setMotion() {
    root.classList.toggle("motion", allowed.matches);
    $("replay").hidden = !allowed.matches;
    if (allowed.matches) return arrange();
    for (const slot of slots) slot.style.removeProperty("--depth");
    count(3);
  }
  allowed.addEventListener("change", setMotion);
  setMotion();
})();
