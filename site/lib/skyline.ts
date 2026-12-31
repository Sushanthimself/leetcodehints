/** Draws a skyline out of code: each tower is a file, each dash a line in it. Same picture on every build. */

export const VIEW = { width: 1600, height: 460 };

function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Layer = { seed: number; tower: number; gap: number; pitch: number; rows: [least: number, most: number] };
type Mark = { x: number; y: number; length: number };

/** markRows gives, for every second tower from the left, which row holds the mistake. */
export function drawLayer({ seed, tower, gap, pitch, rows }: Layer, markRows: number[] = []) {
  const next = random(seed);
  const marks: Mark[] = [];
  let path = "";
  let index = 0;
  for (let x = -tower / 2; x < VIEW.width + tower; x += tower + gap, index++) {
    const marked = index % 2 ? (markRows[(index - 1) / 2] ?? -1) : -1;
    const count = Math.max(marked + 4, Math.round(rows[0] + next() * (rows[1] - rows[0])));
    let indent = 0;
    for (let row = 0; row < count; row++) {
      const y = VIEW.height - 8 - row * pitch;
      indent = Math.max(0, Math.min(4, indent + Math.round(next() * 2.4 - 1.2)));
      const left = Math.round(x + indent * tower * 0.11);
      const length = Math.round((0.22 + next() * 0.62) * (tower - indent * tower * 0.11));
      if (row === marked) marks.push({ x: left, y, length: Math.max(length, tower * 0.4) });
      else if (next() > 0.13) path += `M${left} ${y}h${length}`;
    }
  }
  return { path, marks };
}

/** One smooth line through every mark, left to right. */
export function threadThrough(marks: Mark[], end: { x: number; y: number }) {
  const points = [{ x: -20, y: marks[0].y + 60 }, ...marks.flatMap((mark) => [{ x: mark.x, y: mark.y }, { x: mark.x + mark.length, y: mark.y }]), end];
  return points.reduce((path, point, i) => {
    if (!i) return `M${point.x} ${point.y}`;
    const before = points[i - 1];
    if (before.y === point.y) return `${path}L${point.x} ${point.y}`;
    const middle = Math.round((before.x + point.x) / 2);
    return `${path}C${middle} ${before.y} ${middle} ${point.y} ${point.x} ${point.y}`;
  }, "");
}
