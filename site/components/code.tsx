const WORDS = /\b(class|def|for|in|while|if|else|return|not|and|or)\b/;

/** Code in one colour, with the line that holds the mistake marked. */
export function Code({ lines, mark, numbered = false, className = "" }: { lines: string[]; mark?: number; numbered?: boolean; className?: string }) {
  return (
    <pre className={`code ${className}`}>
      <code>
        {lines.map((line, i) => {
          const indent = line.length - line.trimStart().length;
          const words = line
            .trimStart()
            .split(WORDS)
            .map((part, k) => (k % 2 ? <span key={k} className="word">{part}</span> : part));
          return (
            <span key={i} className="row">
              {numbered && <span className="mr-5 inline-block w-4 select-none text-right text-line">{i + 1}</span>}
              {" ".repeat(indent)}
              {i + 1 === mark ? <span className="marked">{words}</span> : words}
            </span>
          );
        })}
      </code>
    </pre>
  );
}
