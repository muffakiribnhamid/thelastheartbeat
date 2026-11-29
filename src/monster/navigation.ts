import { clearSegment, type Bounds, type Point } from '../player/collision';

export const radius = 0.39;
const cols = 64,
  rows = 122,
  near = -27.4;
export const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.z - b.z);

// The grid is rebuilt only when a physical door clears. A flood search never
// crosses disconnected rooms, and smoothing checks the creature's entire width.
export class Navigation {
  private free = new Uint8Array(cols * rows);
  private previous = new Int32Array(cols * rows);
  private queue = new Int32Array(cols * rows);
  private originZ = near;
  private offset = 0;
  private cell = 0.3;
  private left = -9.4;
  private wide = false;
  constructor(readonly walls: Bounds[]) {
    this.refresh();
  }
  private point(i: number) {
    return {
      x: this.left + (i % cols) * this.cell,
      z: this.originZ + Math.floor(i / cols) * this.cell,
    };
  }
  refresh(offset = this.offset, wide = this.wide) {
    this.offset = offset;
    this.wide = wide;
    this.cell = wide ? 0.56 : 0.3;
    this.left = wide ? -17.6 : -9.4;
    this.originZ = offset + (wide ? -49 : near);
    const local = this.walls.filter(
      (w) =>
        w.maxZ >= this.originZ - 1 &&
        w.minZ <= this.originZ + rows * this.cell + 1,
    );
    for (let i = 0; i < this.free.length; i++) {
      const p = this.point(i);
      this.free[i] = Number(clearSegment(p, p, local, radius + 0.008));
    }
  }
  private nearest(p: Point, padding = 0.015) {
    const cx = Math.round((p.x - this.left) / this.cell),
      cz = Math.round((p.z - this.originZ) / this.cell);
    let best = -1,
      score = Infinity;
    for (let z = Math.max(0, cz - 2); z <= Math.min(rows - 1, cz + 2); z++)
      for (let x = Math.max(0, cx - 2); x <= Math.min(cols - 1, cx + 2); x++) {
        const i = z * cols + x;
        if (!this.free[i]) continue;
        const q = this.point(i),
          d = distance(p, q);
        if (d < score && clearSegment(p, q, this.walls, padding)) {
          score = d;
          best = i;
        }
      }
    return best;
  }
  path(a: Point, b: Point, clearance = radius): Point[] {
    if (clearSegment(a, b, this.walls, clearance)) return [{ x: b.x, z: b.z }];
    const start = this.nearest(a, clearance),
      goal = this.nearest(b);
    if (start < 0 || goal < 0) return [];
    const prev = this.previous;
    prev.fill(-1);
    prev[start] = start;
    let read = 0,
      write = 1;
    this.queue[0] = start;
    const offsets = [1, -1, cols, -cols];
    while (read < write && prev[goal] === -1) {
      const i = this.queue[read++];
      for (const offset of offsets) {
        const j = i + offset;
        if (
          j < 0 ||
          j >= prev.length ||
          prev[j] !== -1 ||
          !this.free[j] ||
          Math.abs((i % cols) - (j % cols)) > 1
        )
          continue;
        prev[j] = i;
        this.queue[write++] = j;
      }
    }
    if (prev[goal] === -1) return [];
    const raw: Point[] = [];
    for (let i = goal; i !== start; i = prev[i]) raw.push(this.point(i));
    raw.push(this.point(start));
    raw.reverse();
    if (clearSegment(raw[raw.length - 1], b, this.walls, clearance))
      raw.push({ x: b.x, z: b.z });
    const result: Point[] = [];
    let anchor = a;
    for (let i = 0; i < raw.length;) {
      let j = i;
      while (
        j + 1 < raw.length &&
        clearSegment(anchor, raw[j + 1], this.walls, clearance)
      )
        j++;
      const next = raw[j];
      if (!clearSegment(anchor, next, this.walls, clearance)) return result;
      result.push(next);
      anchor = next;
      i = j + 1;
    }
    return result;
  }
}
