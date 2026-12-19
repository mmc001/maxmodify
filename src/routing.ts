import { catalog, endpoint, type Part, type Point, type Wire } from "./model";
type Segment = [Point, Point];

// Pin exits rotate with the part. The route between exits is purely visual.
export function router(parts: Part[], pins: Map<string, Point>) {
  const exits = new Map<string, Point>();
  const obstacles = parts.map((p) => {
    const { w, h, pins: local } = catalog[p.kind];
    for (const q of local) {
      const x = q.x === 0 ? -22 : q.x === w ? w + 22 : q.x;
      const y = q.y === 0 ? -34 : q.y === h ? h + 22 : q.y;
      exits.set(p.id + "." + q.name, endpoint(p, { x, y }));
    }
    const a = endpoint(p, { x: -10, y: -26 }),
      b = endpoint(p, { x: w + 10, y: h + 10 });
    return {
      l: Math.min(a.x, b.x),
      r: Math.max(a.x, b.x),
      t: Math.min(a.y, b.y),
      b: Math.max(a.y, b.y),
    };
  });
  const used: Segment[] = [];
  function cost(a: Point, b: Point) {
    const x1 = Math.min(a.x, b.x),
      x2 = Math.max(a.x, b.x),
      y1 = Math.min(a.y, b.y),
      y2 = Math.max(a.y, b.y);
    let score = x2 - x1 + y2 - y1;
    for (const box of obstacles)
      if (x2 > box.l && x1 < box.r && y2 > box.t && y1 < box.b) score += 10000;
    for (const [p, q] of used) {
      const dx =
        Math.min(x2, Math.max(p.x, q.x)) - Math.max(x1, Math.min(p.x, q.x));
      const dy =
        Math.min(y2, Math.max(p.y, q.y)) - Math.max(y1, Math.min(p.y, q.y));
      if ((dx > 0 && dy < 0 && dy > -9) || (dy > 0 && dx < 0 && dx > -9))
        score += 750;
      if (dx >= 0 && dy >= 0) score += dx + dy > 0 ? 1000 + dx + dy : 20;
    }
    return score;
  }
  // Compare orthogonal paths along clearance lines; bends remain fixed waypoints.
  function between(a: Point, b: Point) {
    const xs = new Set([(a.x + b.x) / 2]),
      ys = new Set([(a.y + b.y) / 2]);
    for (const box of obstacles) {
      xs.add(box.l - 8);
      xs.add(box.r + 8);
      ys.add(box.t - 8);
      ys.add(box.b + 8);
    }
    for (const q of [a, b])
      for (const n of [-24, -12, 12, 24]) {
        xs.add(q.x + n);
        ys.add(q.y + n);
      }
    let best: Point[] = [],
      score = Infinity;
    function consider(...via: Point[]) {
      let prev = a,
        sum = 0;
      const path = [];
      for (const q of [...via, b]) {
        if (q.x === prev.x && q.y === prev.y) continue;
        sum += cost(prev, q) + 14;
        if (sum >= score) return;
        path.push(q);
        prev = q;
      }
      score = sum;
      best = path;
    }
    consider({ x: a.x, y: b.y });
    consider({ x: b.x, y: a.y });
    for (const x of xs) consider({ x, y: a.y }, { x, y: b.y });
    for (const y of ys) consider({ x: a.x, y }, { x: b.x, y });
    if (score >= 1000) {
      const mid = [...xs]
        .sort(
          (x, y) =>
            Math.abs(x - (a.x + b.x) / 2) - Math.abs(y - (a.x + b.x) / 2),
        )
        .slice(0, 12);
      for (const x of mid)
        for (const y of ys) {
          consider({ x: a.x, y }, { x, y }, { x, y: b.y });
          consider({ x, y: a.y }, { x, y }, { x: b.x, y });
        }
    }
    return best;
  }
  function route(w: Pick<Wire, "a" | "bends">, target: Point, end?: string) {
    const pts = [pins.get(w.a)!, exits.get(w.a)!];
    for (const next of [...w.bends, end ? exits.get(end)! : target])
      pts.push(...between(pts.at(-1)!, next));
    if (end) pts.push(target);
    if (end)
      for (let i = 1; i < pts.length; i++) used.push([pts[i - 1], pts[i]]);
    return pts.map(({ x, y }, i) => (i ? "L" : "M") + x + " " + y).join(" ");
  }
  return route;
}
