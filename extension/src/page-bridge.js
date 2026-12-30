/**
 * Runs in LeetCode's own page context, the only place its problem data and
 * code editor can be read. It answers one kind of request and changes nothing.
 */
(() => {
  if (window.__lchBridge) return;
  window.__lchBridge = true;

  const slugNow = () => /^\/problems\/([a-z0-9-]+)/.exec(location.pathname)?.[1] || null;

  /** LeetCode embeds the first problem's data in the page. It goes stale after in-page navigation. */
  function readQuestion(slug) {
    try {
      const data = JSON.parse(document.getElementById("__NEXT_DATA__").textContent);
      const question = {};
      for (const query of data.props.pageProps.dehydratedState.queries) {
        const part = query.state?.data?.question;
        if (part) Object.assign(question, part);
      }
      if (question.titleSlug !== slug || !question.content) return null;
      return {
        title: question.title,
        difficulty: question.difficulty,
        content: question.content,
        tags: (question.topicTags || []).map((tag) => tag.name),
        starters: Object.fromEntries((question.codeSnippets || []).map((s) => [s.langSlug, s.code])),
      };
    } catch {
      return null;
    }
  }

  function readEditor() {
    try {
      const editors = window.monaco.editor.getEditors?.() || [];
      const main = editors.find((e) => e.getModel() && !e.getRawOptions?.().readOnly && e.getModel().getLanguageId() !== "plaintext");
      const model = main?.getModel() || window.monaco.editor.getModels().find((m) => m.getLanguageId() !== "plaintext");
      return model ? { code: model.getValue(), editorLanguage: model.getLanguageId() } : null;
    } catch {
      return null;
    }
  }

  window.addEventListener("message", (event) => {
    if (event.source !== window || event.data?.lch !== "ask") return;
    const slug = slugNow();
    const reply = { slug, question: readQuestion(slug), editor: readEditor() };
    window.postMessage({ lch: "answer", id: event.data.id, reply }, location.origin);
  });
})();
