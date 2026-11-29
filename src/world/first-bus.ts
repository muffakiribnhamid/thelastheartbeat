import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sign } from './surfaces';

// Seen from the shelter, with its front facing south and the platform on its left.
export function firstBus() {
  const bus = new T.Group();
  const panels: T.BufferGeometry[] = [];
  const box = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
  ) => {
    const g = new T.BoxGeometry(w, h, d);
    const tint = new T.Color(color);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
    g.setAttribute('color', new T.BufferAttribute(colors, 3));
    panels.push(g.translate(x, y, z));
  };
  box(0, 1.49, 0, 2.32, 2.04, 6.65, 0x758777);
  box(0, 2.53, 0, 2.36, 0.13, 6.8, 0xb3b7a3);
  box(0, 0.58, 0, 2.34, 0.22, 6.58, 0x394443);
  box(0, 1.84, 3.34, 2.04, 0.81, 0.06, 0x324849);
  box(0, 1.86, 3.385, 0.05, 0.82, 0.04, 0x59615a);
  // The driver's head and the parked wipers read as silhouettes against the glass.
  box(0.55, 1.83, 3.379, 0.2, 0.24, 0.018, 0x293d3c);
  box(0.55, 1.62, 3.379, 0.42, 0.18, 0.018, 0x293d3c);
  for (const side of [-1, 1]) {
    box(side * 0.53, 1.52, 3.39, 0.68, 0.025, 0.025, 0x202e2b);
    box(side * 0.61, 2.56, 3.31, 0.11, 0.05, 0.035, 0xe4b77f);
  }
  box(0, 0.74, 3.35, 0.42, 0.1, 0.055, 0xc3bbae);
  box(0, 0.43, 3.35, 2.39, 0.16, 0.12, 0x37413d);
  for (const side of [-1, 1]) {
    box(side * 0.86, 0.86, 3.354, 0.35, 0.14, 0.08, 0xf8e4b4);
    box(side * 1.165, 1.1, 0, 0.032, 0.18, 6.58, 0x894d3d);
    for (let i = 0; i < 5; i++)
      box(side * 1.167, 1.88, -2.66 + i * 1.06, 0.035, 0.73, 0.93, 0x324849);
    for (const z of [-2.01, 1.92]) {
      const tire = new T.CylinderGeometry(0.44, 0.44, 0.25, 10).rotateZ(
        Math.PI / 2,
      );
      const colors = new Float32Array(tire.attributes.position.count * 3).fill(
        0.043,
      );
      tire.setAttribute('color', new T.BufferAttribute(colors, 3));
      panels.push(tire.translate(side * 1.06, 0.44, z));
    }
  }
  const fixed = mergeGeometries(panels)!;
  panels.forEach((g) => g.dispose());
  bus.add(new T.Mesh(fixed, new T.MeshBasicMaterial({ vertexColors: true })));
  const board = sign(
    '06:10   /   TOWN CENTRE',
    1.83,
    0.26,
    '#192723',
    '#f4d79e',
  );
  board.position.set(0, 2.376, 3.353);
  bus.add(board);
  // A dark doorway and two sliding glass leaves, all on the platform side.
  const frame = new T.Mesh(
    new T.BoxGeometry(0.06, 1.9, 1.12),
    new T.MeshBasicMaterial({ color: 0x26312c }),
  );
  frame.position.set(1.18, 1.41, 2.48);
  bus.add(frame);
  const door = new T.BoxGeometry(0.09, 1.78, 0.53);
  const glass = new T.MeshBasicMaterial({ color: 0x50655f });
  const leaves = [-1, 1].map((side) => {
    const m = new T.Mesh(door, glass);
    m.position.set(1.22, 1.41, 2.48 + side * 0.28);
    bus.add(m);
    return m;
  });
  bus.position.set(-4.7, 0.04, -28);
  function update(t: number, cycle: boolean, reducedMotion: boolean) {
    const travel = reducedMotion ? 1 : T.MathUtils.smootherstep(t, 0, 4.2);
    bus.position.z = -28 + travel * 20;
    const opening = cycle ? 0 : T.MathUtils.smoothstep(t, 4.25, 5.1);
    leaves.forEach(
      (m, i) => (m.position.z = 2.48 + (i ? 1 : -1) * (0.28 + 0.45 * opening)),
    );
  }
  return { bus, update };
}
