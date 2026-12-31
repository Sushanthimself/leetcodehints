/** Three lines of code, one of them remembered. */
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5 font-medium tracking-[-0.02em]">
      <svg viewBox="0 0 20 20" className="size-5" fill="none" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
        <path d="M2 4h11" stroke="currentColor" />
        <path d="M6 10h12" stroke="var(--color-memory)" />
        <path d="M6 16h7" stroke="currentColor" />
      </svg>
      LeetCode Hints
    </span>
  );
}
