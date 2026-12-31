/** Small DOM helpers. Text from the server is only ever added as text, never as HTML. */
LCH.dom = (() => {
  function h(tag, props = {}, ...children) {
    const el = document.createElement(tag);
    for (const [name, value] of Object.entries(props)) {
      if (value === null || value === undefined || value === false) continue;
      if (name === "class") el.className = value;
      else if (name === "onclick") el.addEventListener("click", value);
      else el.setAttribute(name, value === true ? "" : value);
    }
    el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
    return el;
  }

  const ICONS = {
    minimise: "M5 12h14",
    close: "M6 6l12 12M18 6L6 18",
    check: "M5 13l4.5 4.5L19 7.5",
    up: "M7 11v9H4v-9h3zm0 0l4-7a2 2 0 012 2v3h5a2 2 0 012 2.3l-1.2 6A2 2 0 0116.800 20H7",
    down: "M17 13V4h3v9h-3zm0 0l-4 7a2 2 0 01-2-2v-3H6a2 2 0 01-2-2.300l1.200-6A2 2 0 017.200 4H17",
  };

  function icon(name) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", ICONS[name]);
    path.setAttribute("pathLength", "1"); // Lets the stylesheet draw a line from 0 to 1.
    svg.append(path);
    return svg;
  }

  /** Shows `backticked` parts as inline code and drops stray Markdown bold. */
  function rich(text) {
    return String(text)
      .replace(/\*\*(.+?)\*\*/g, "$1")
      .split(/(`[^`\n]+`)/)
      .filter(Boolean)
      .map((part) => (part.length > 2 && part.startsWith("`") && part.endsWith("`") ? h("code", {}, part.slice(1, -1)) : part));
  }

  return { h, icon, rich };
})();
