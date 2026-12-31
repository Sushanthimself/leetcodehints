import { drawLayer, threadThrough, VIEW } from "@/lib/skyline";
import { Drift } from "./drift";

const far = drawLayer({ seed: 11, tower: 66, gap: 20, pitch: 9, rows: [22, 47] });
const middle = drawLayer({ seed: 5, tower: 98, gap: 34, pitch: 11, rows: [14, 33] });
const near = drawLayer({ seed: 23, tower: 146, gap: 62, pitch: 15, rows: [9, 22] }, [3, 9, 5]);
const threads = {
  card: threadThrough(near.marks, { x: 1260, y: 30 }),
  onward: threadThrough(near.marks, { x: VIEW.width + 20, y: 330 }),
};

/** Many files, the same mistake lit in several of them, and one thread joining them up. */
export function Skyline({ to, className = "" }: { to: keyof typeof threads; className?: string }) {
  return (
    <div className={`skyline ${className}`} aria-hidden="true">
      <svg viewBox={`0 0 ${VIEW.width} ${VIEW.height}`} preserveAspectRatio="xMidYMax slice">
        <Drift depth={6}>
          <g className="grow text-fg/[0.035]" style={{ "--at": "0ms" } as React.CSSProperties}><path d={far.path} strokeWidth="4" /></g>
        </Drift>
        <Drift depth={14}>
          <g className="grow text-fg/[0.05]" style={{ "--at": "120ms" } as React.CSSProperties}><path d={middle.path} strokeWidth="5" /></g>
        </Drift>
        <Drift depth={28}>
          <g className="grow text-fg/[0.15]" style={{ "--at": "240ms" } as React.CSSProperties}><path d={near.path} strokeWidth="6" /></g>
          <path className="thread" d={threads[to]} pathLength="1" />
          {near.marks.map((mark, i) => (
            <line key={i} className="mark" x1={mark.x} x2={mark.x + mark.length} y1={mark.y} y2={mark.y} style={{ "--n": i } as React.CSSProperties} />
          ))}
        </Drift>
      </svg>
    </div>
  );
}
