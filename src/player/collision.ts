export interface Bounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  active: boolean;
  height: number;
}
export function bounds(
  x: number,
  z: number,
  w: number,
  d: number,
  height = 4,
): Bounds {
  return {
    minX: x - w / 2,
    maxX: x + w / 2,
    minZ: z - d / 2,
    maxZ: z + d / 2,
    active: true,
    height,
  };
}
export function canStand(x: number, z: number, walls: Bounds[], r = 0.26) {
  return walls.every((b) => {
    if (!b.active) return true;
    const dx = x - Math.max(b.minX, Math.min(x, b.maxX));
    const dz = z - Math.max(b.minZ, Math.min(z, b.maxZ));
    return dx * dx + dz * dz >= r * r;
  });
}

export interface Point {
  x: number;
  z: number;
}
// Slab intersection also gives the entry/exit heights of an eye ray over low cover.
export function clearSegment(
  a: Point,
  b: Point,
  walls: Bounds[],
  padding = 0,
  eye = 0,
  targetEye = 0,
) {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  for (const wall of walls) {
    if (!wall.active) continue;
    const left = wall.minX - padding,
      right = wall.maxX + padding,
      near = wall.minZ - padding,
      far = wall.maxZ + padding;
    let lo = 0,
      hi = 1;
    if (dx === 0) {
      if (a.x < left || a.x > right) continue;
    } else {
      const t1 = (left - a.x) / dx,
        t2 = (right - a.x) / dx;
      lo = Math.max(lo, Math.min(t1, t2));
      hi = Math.min(hi, Math.max(t1, t2));
    }
    if (dz === 0) {
      if (a.z < near || a.z > far) continue;
    } else {
      const t1 = (near - a.z) / dz,
        t2 = (far - a.z) / dz;
      lo = Math.max(lo, Math.min(t1, t2));
      hi = Math.min(hi, Math.max(t1, t2));
    }
    if (
      lo <= hi &&
      eye + Math.min((targetEye - eye) * lo, (targetEye - eye) * hi) <=
        wall.height
    )
      return false;
  }
  return true;
}
