export type ScreenPoint<T> = { x: number; y: number; item: T };
export type Cluster<T> = { x: number; y: number; items: T[] };

/**
 * Greedy screen-space clustering: points closer than `radius` pixels are grouped and the cluster is placed at
 * their centroid. Deterministic (input order) and O(n·k), which is plenty for a personal portfolio.
 */
export function clusterPoints<T>(points: ScreenPoint<T>[], radius: number): Cluster<T>[] {
  const clusters: (Cluster<T> & { sx: number; sy: number })[] = [];
  const r2 = radius * radius;
  for (const p of points) {
    let target: (typeof clusters)[number] | undefined;
    for (const c of clusters) {
      const dx = c.x - p.x;
      const dy = c.y - p.y;
      if (dx * dx + dy * dy <= r2) {
        target = c;
        break;
      }
    }
    if (target) {
      target.items.push(p.item);
      target.sx += p.x;
      target.sy += p.y;
      target.x = target.sx / target.items.length;
      target.y = target.sy / target.items.length;
    } else {
      clusters.push({ x: p.x, y: p.y, sx: p.x, sy: p.y, items: [p.item] });
    }
  }
  return clusters.map(({ x, y, items }) => ({ x, y, items }));
}
