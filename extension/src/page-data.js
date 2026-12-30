/** Works out which problem is open and what is in the editor. */
globalThis.LCH = globalThis.LCH || {};

LCH.page = (() => {
  const text = (value, max) => (typeof value === "string" ? value.slice(0, max) : "");

  function slug() {
    return /^\/problems\/([a-z0-9-]+)/.exec(location.pathname)?.[1] || null;
  }

  /** The page could send anything, so every field is checked by the reader below. */
  function ask() {
    return new Promise((resolve) => {
      const id = crypto.randomUUID();
      const done = (value) => {
        clearTimeout(timer);
        window.removeEventListener("message", listen);
        resolve(value);
      };
      const listen = (event) => {
        if (event.source === window && event.data?.lch === "answer" && event.data.id === id) done(event.data.reply);
      };
      const timer = setTimeout(() => done(null), 1000);
      window.addEventListener("message", listen);
      window.postMessage({ lch: "ask", id }, location.origin);
    });
  }

  const escapeHtml = (value) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  /** Reads the drawn page. The title link must match the address, or we would read the previous problem. */
  function scrape(wanted) {
    const heading = [...document.querySelectorAll(`a[href^="/problems/${wanted}/"]`)]
      .map((el) => el.textContent.trim())
      .find((t) => /^\d+\.\s/.test(t) && t.length < 200);
    const statement = document.querySelector('[data-track-load="description_content"]')?.innerText.trim();
    if (!heading || !statement) return null;
    const difficulty = [...document.querySelectorAll('[class*="difficulty"], [class*="Difficulty"]')]
      .map((el) => el.textContent.trim())
      .find((t) => /^(Easy|Medium|Hard)$/.test(t));
    return { title: heading.replace(/^\d+\.\s*/, ""), difficulty: difficulty || "Unknown", content: escapeHtml(statement) };
  }

  /** Waits for LeetCode to draw the problem, for up to five seconds. */
  async function readProblem(wanted) {
    for (let i = 0; i < 10; i += 1) {
      if (slug() !== wanted) return null;
      const reply = await ask();
      const q = reply?.slug === wanted ? reply.question : null;
      if (q?.title && q?.content) {
        return {
          slug: wanted,
          title: text(q.title, 200),
          difficulty: text(q.difficulty, 20),
          content: text(q.content, 40000),
          tags: Array.isArray(q.tags) ? q.tags.slice(0, 20).map((t) => text(t, 60)) : [],
          starters: q.starters && typeof q.starters === "object" ? q.starters : {},
          source: "page",
        };
      }
      // After in-page navigation only the drawn page is up to date. Give it a moment to change.
      const drawn = i > 0 && scrape(wanted);
      if (drawn) return { slug: wanted, tags: [], starters: {}, source: "dom", ...drawn };
      await new Promise((r) => setTimeout(r, 500));
    }
    return null;
  }

  const EDITOR_LANGUAGES = {
    python: "python3", cpp: "cpp", java: "java", c: "c", csharp: "csharp", javascript: "javascript", typescript: "typescript",
    go: "golang", golang: "golang", kotlin: "kotlin", swift: "swift", rust: "rust", ruby: "ruby", php: "php", dart: "dart",
    scala: "scala", elixir: "elixir", erlang: "erlang", racket: "racket", scheme: "racket", mysql: "mysql", sql: "mysql",
    pgsql: "postgresql", shell: "bash", python3: "python3", pythondata: "pythondata",
  };

  async function readEditor() {
    const editor = (await ask())?.editor;
    if (!editor || typeof editor.code !== "string") return null;
    return { code: editor.code, language: EDITOR_LANGUAGES[editor.editorLanguage] || null };
  }

  /** LeetCode marks its dark theme with a class on <html>. */
  const isDark = () => document.documentElement.classList.contains("dark");

  return { slug, readProblem, readEditor, isDark };
})();
