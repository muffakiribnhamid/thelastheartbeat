import { buildFinalSector, exterior } from './final-sector';
import type { FinalAction } from '../game/final-chapter';
import { buildMaintenance } from './maintenance-floor';
import type { MaintenanceAction } from '../game/maintenance';
import { buildUpperFloor } from './upper-floors';
import { levels, type Level } from '../game/levels';
import * as T from 'three';
import { dressWard } from './ward-details';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bounds, type Bounds } from '../player/collision';
import { surface, sign, seeded } from './surfaces';

export type TargetId =
  | 'breaker'
  | 'card'
  | 'lock'
  | 'record'
  | 'lab'
  | 'generator'
  | 'console'
  | 'hide'
  | 'purge'
  | 'dispatch'
  | MaintenanceAction
  | FinalAction;
export interface Target {
  id: TargetId;
  mesh: T.Mesh;
  position: T.Vector3;
  label: string;
  slot?: number;
  entry?: string;
  echo?: string;
}
const solid = (color: number, metalness = 0) =>
  new T.MeshStandardMaterial({ color, metalness, roughness: 0.69 });
const lit = (color: number) => new T.MeshBasicMaterial({ color });
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

export function buildFacility(scene: T.Scene) {
  const walls: Bounds[] = [],
    targets: Target[] = [];
  const plaster = surface('wall', [152, 152, 130]),
    tile = surface('tile', [105, 125, 112]);
  const floor = surface('floor', [103, 112, 105]),
    iron = surface('steel', [66, 71, 64]);
  const pale = surface('steel', [128, 138, 126]),
    cloth = surface('linen', [168, 170, 151]);
  const black = solid(0x1a231e),
    steel = solid(0x83928a, 0.55),
    rubber = solid(0x232624);
  const red = solid(0x753a31),
    glass = solid(0x26352f, 0.5);
  const batches = new Map<T.Material, T.BufferGeometry[]>();
  function part(
    geo: T.BufferGeometry,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    rot?: T.Euler,
  ) {
    const m = new T.Matrix4().compose(
      v(x, y, z),
      new T.Quaternion().setFromEuler(rot ?? new T.Euler()),
      v(1, 1, 1),
    );
    geo.applyMatrix4(m);
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat)!.push(geo);
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: T.Material,
    block = false,
  ) {
    const geo = new T.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv,
      norm = geo.attributes.normal,
      pos = geo.attributes.position;
    for (let i = 0; i < uv.count; i++) {
      const horiz = Math.abs(norm.getY(i)) > 0.5,
        side = Math.abs(norm.getX(i)) > 0.5;
      uv.setXY(
        i,
        (side ? pos.getZ(i) + z : pos.getX(i) + x) / 2,
        (horiz ? pos.getZ(i) + z : pos.getY(i) + y) / 2,
      );
    }
    part(geo, mat, x, y, z);
    if (block) walls.push(bounds(x, z, w, d, y + h / 2));
  }
  function rod(
    a: T.Vector3,
    b: T.Vector3,
    r: number,
    mat: T.Material,
    segments = 8,
  ) {
    const delta = b.clone().sub(a),
      mid = a.clone().lerp(b, 0.5);
    const rotation = new T.Euler().setFromQuaternion(
      new T.Quaternion().setFromUnitVectors(
        v(0, 1, 0),
        delta.clone().normalize(),
      ),
    );
    part(
      new T.CylinderGeometry(r, r, delta.length(), segments),
      mat,
      mid.x,
      mid.y,
      mid.z,
      rotation,
    );
  }
  function label(
    s: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    bg: string,
    fg: string,
    angle = 0,
  ) {
    const mesh = sign(s, w, h, bg, fg);
    mesh.position.set(x, y, z);
    mesh.rotation.y = angle;
    scene.add(mesh);
    return mesh;
  }
  function wall(x: number, z: number, w: number, d: number) {
    box(x, 2.68, z, w, 2.04, d, plaster, true);
    box(x, 0.86, z, w + 0.018, 1.72, d + 0.018, tile);
    box(x, 1.69, z, w + 0.04, 0.085, d + 0.04, iron);
    box(x, 0.09, z, w + 0.05, 0.16, d + 0.05, black);
  }
  box(0, -0.09, -8, 6.3, 0.18, 32, floor);
  box(0, 3.76, -8, 6.4, 0.12, 32, iron);
  wall(0, 8.05, 6.4, 0.2);
  wall(-2.08, -24.05, 2.04, 0.22);
  wall(2.08, -24.05, 2.04, 0.22);
  box(0, 3.08, -24.05, 2.15, 1.24, 0.24, plaster);
  box(0, -0.09, -25.55, 3.0, 0.18, 3.2, floor);
  box(0, 3.76, -25.55, 3.0, 0.12, 3.2, iron);
  wall(-1.48, -25.56, 0.2, 3.2);
  wall(1.48, -25.56, 0.2, 3.2);
  wall(0, -27.13, 3.15, 0.22);
  for (const [side, start, end] of [
    [-1, -24, -15.4],
    [-1, -13.4, -5.6],
    [-1, -3.6, 8],
    [1, -24, -13.75],
    [1, -12.32, -12],
    [1, -10, 8],
  ]) {
    wall(side * 3.12, (start + end) / 2, 0.24, end - start);
  }
  // Both annexes use real openings. Their roof, skirting, and floor share the corridor grid.
  function annex(side: number, z: number) {
    const cx = side * 5.9;
    box(cx, -0.09, z, 5.6, 0.18, 6, floor);
    box(cx, 3.76, z, 5.6, 0.12, 6, iron);
    if (side < 0) wall(side * 8.72, z, 0.24, 6);
    else {
      // Retain the full collision boundary while opening a sealed observation bay in the wall.
      walls.push(bounds(8.72, z, 0.24, 6));
      box(8.72, 0.39, z, 0.24, 0.78, 6, tile);
      box(8.72, 3.35, z, 0.24, 0.75, 6, plaster);
      for (const dz of [-2.77, 2.77])
        box(8.72, 1.86, z + dz, 0.25, 2.25, 0.48, plaster);
    }
    if (side === -1) {
      wall(-7.64, z - 3, 2.04, 0.22);
      wall(-3.92, z - 3, 1.72, 0.22);
    } else wall(cx, z - 3, 5.8, 0.22);
    wall(cx, z + 3, 5.8, 0.22);
  }
  annex(-1, -4.6);
  annex(1, -11);
  // Recovery's second doorway feeds an L-shaped service passage around the main hall.
  box(-5.8, -0.09, -11.55, 2.12, 0.18, 8.1, floor);
  box(-5.8, 3.76, -11.55, 2.12, 0.12, 8.1, iron);
  wall(-6.84, -11.56, 0.2, 8.1);
  wall(-4.78, -10.51, 0.2, 5.8);
  box(-3.98, -0.09, -14.44, 1.79, 0.18, 2.14, floor);
  box(-3.98, 3.76, -14.44, 1.79, 0.12, 2.14, iron);
  wall(-3.94, -13.41, 1.87, 0.2);
  wall(-4.96, -15.5, 3.93, 0.2);
  label('SERVICE RETURN', -5.76, 2.2, -15.38, 1.24, 0.19, '#394639', '#b9c9ad');
  for (const z of [-8.4, -11.2, -14.15])
    box(-6.7, 0.45, z, 0.06, 0.09, 0.52, lit(0x98ae88));
  // Full-height screens provide sight breaks with enough space on both sides.
  box(-1.2, 1.02, -9.4, 1.55, 2.04, 0.14, pale, true);

  for (const [side, z] of [
    [-1, -4.6],
    [1, -11],
  ]) {
    box(side * 3.12, 3.25, z, 0.25, 0.9, 2, plaster);
    for (const off of [-1, 1])
      box(side * 3.12, 1.46, z + off, 0.37, 2.92, 0.11, iron);
    box(side * 3.12, 2.88, z, 0.37, 0.12, 2.1, iron);
  }
  // Recessed ward doors and wired observation lights break up the long sightline.
  function sealedDoor(side: number, z: number, number: string) {
    const x = side * 2.97;
    box(x, 1.36, z, 0.12, 2.72, 1.65, black);
    box(x - side * 0.07, 1.31, z, 0.075, 2.59, 1.47, pale);
    box(x - side * 0.12, 1.86, z, 0.07, 0.65, 0.92, iron);
    box(x - side * 0.16, 1.86, z, 0.035, 0.52, 0.78, glass);
    for (let i = -2; i <= 2; i++)
      box(x - side * 0.182, 1.86, z + i * 0.14, 0.015, 0.52, 0.012, steel);
    box(x - side * 0.16, 1, z + 0.48, 0.11, 0.055, 0.21, steel);
    box(x - side * 0.12, 0.29, z, 0.03, 0.37, 1.3, iron);
    label(
      number,
      x - side * 0.14,
      2.47,
      z,
      0.83,
      0.2,
      '',
      '#384840',
      (-side * Math.PI) / 2,
    );
  }
  sealedDoor(1, 1.8, 'THEATRE 04');
  sealedDoor(-1, 2.8, 'SURGERY');
  sealedDoor(1, -5.2, 'WARD 02');
  sealedDoor(-1, -12.4, 'WARD 03');
  sealedDoor(1, -17.3, 'DECON');
  label('04', 2.975, 2.6, 3.6, 1.45, 0.99, '', '#918e77', -Math.PI / 2);
  label(
    'RECOVERY  01',
    -2.963,
    3.23,
    -4.6,
    1.83,
    0.25,
    '#283d37',
    '#c6c9ac',
    Math.PI / 2,
  );
  label(
    'RESTRICTED LAB',
    2.963,
    3.23,
    -11,
    1.83,
    0.25,
    '#283d37',
    '#c6c9ac',
    -Math.PI / 2,
  );
  for (const side of [-1, 1]) {
    for (const [a, b] of side < 0
      ? [
          [-24, -15.5],
          [-13.3, -5.8],
          [-3.4, 8],
        ]
      : [
          [-24, -13.85],
          [-9.8, 8],
        ]) {
      box(side * 2.93, 0.9, (a + b) / 2, 0.085, 0.12, b - a, iron);
    }
    for (let i = 0; i < 3; i++) {
      const x = side * (2.73 - i * 0.23),
        y = 3.44 - i * 0.065,
        r = i === 0 ? 0.104 : 0.065;
      rod(v(x, y, -24), v(x, y, 8), r, iron);
      for (let z = -23; z < 8; z += 2.85)
        rod(v(x, y, z), v(x, y, z + 0.075), r + 0.024, black);
    }
  }
  for (let z = -22; z < 8; z += 4.5) {
    box(0, 3.52, z, 6.1, 0.22, 0.2, iron);
    for (const side of [-1, 1])
      box(side * 2.9, 2.64, z, 0.18, 1.82, 0.19, iron);
  }

  // A draped theatre trolley. The asymmetric cloth is a small triangulated surface.
  function trolley(x: number, z: number) {
    box(x, 0.87, z, 0.98, 0.12, 2.22, iron, true);
    walls[walls.length - 1].height = 1.31; // Draped linen conceals a crouching subject.
    box(x, 0.98, z, 0.91, 0.15, 2.13, pale);
    box(x, 0.33, z, 0.78, 0.055, 1.72, iron);
    for (const dx of [-0.39, 0.39])
      for (const dz of [-0.87, 0.87]) {
        rod(v(x + dx, 0.18, z + dz), v(x + dx, 0.86, z + dz), 0.027, steel);
        part(
          new T.CylinderGeometry(0.105, 0.105, 0.065, 10),
          rubber,
          x + dx,
          0.115,
          z + dz,
          new T.Euler(0, 0, Math.PI / 2),
        );
      }
    for (const dx of [-0.54, 0.54]) {
      rod(v(x + dx, 1.24, z - 0.6), v(x + dx, 1.24, z + 0.59), 0.021, steel);
      for (const dz of [-0.6, 0.59])
        rod(v(x + dx, 0.87, z + dz), v(x + dx, 1.24, z + dz), 0.022, steel);
    }
    const verts: number[] = [],
      uv: number[] = [],
      indices: number[] = [];
    for (let j = 0; j <= 18; j++)
      for (let i = 0; i <= 12; i++) {
        const u = (i - 6) / 6,
          k = (j - 9) / 9;
        const dx = Math.sign(u) * Math.min(Math.abs(u) * 0.71, 0.52);
        const dz = Math.sign(k) * Math.min(Math.abs(k) * 1.36, 1.13);
        const drop = Math.max(
          0,
          (Math.abs(u) - 0.7) * 1.4,
          (Math.abs(k) - 0.81) * 1.8,
        );
        const mound =
          0.32 * Math.exp(-u * u * 3.5 - k * k * 4.1) +
          0.11 * Math.exp(-u * u * 8 - (k + 0.69) ** 2 * 32);
        const wrinkle =
          0.027 * Math.sin(j * 1.8 + i * 0.42) +
          0.015 * Math.cos(i * 2 - j * 0.72);
        verts.push(
          dx + 0.025 * Math.sin(j + i * 0.6),
          1.085 + mound - drop + wrinkle,
          dz + 0.015 * Math.sin(i * 1.6),
        );
        uv.push(u, k);
        if (i < 12 && j < 18) {
          const n = j * 13 + i;
          indices.push(n, n + 13, n + 1, n + 1, n + 13, n + 14);
        }
      }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    cloth.side = T.DoubleSide;
    part(geo, cloth, x, 0, z);
  }
  trolley(0.91, -0.2);
  trolley(-6.55, -6.38);
  function dripStand(x: number, z: number) {
    rod(v(x, 0.12, z), v(x, 2.23, z), 0.021, steel);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.4;
      rod(
        v(x, 0.16, z),
        v(x + Math.cos(a) * 0.34, 0.07, z + Math.sin(a) * 0.34),
        0.02,
        iron,
      );
    }
    rod(v(x - 0.28, 2.2, z), v(x + 0.32, 2.2, z), 0.017, steel);
    rod(v(x + 0.25, 1.98, z), v(x + 0.25, 2.2, z), 0.013, steel);
    box(x + 0.25, 1.91, z, 0.16, 0.24, 0.075, pale);
    box(x + 0.25, 1.85, z + 0.04, 0.13, 0.062, 0.01, red);
    rod(v(x + 0.25, 1.78, z), v(x + 0.37, 1.23, z + 0.13), 0.008, pale);
    rod(v(x + 0.37, 1.23, z + 0.13), v(x + 0.16, 0.92, z + 0.24), 0.008, pale);
    walls.push(bounds(x, z, 0.35, 0.35));
  }
  dripStand(1.83, -1.06);
  // A CRT on a wheeled pedestal sits at the head of the operating table.
  const mx = 0.99,
    mz = -1.98;
  box(mx, 0.13, mz, 0.6, 0.09, 0.48, iron, true);
  rod(v(mx, 0.16, mz), v(mx, 1.27, mz), 0.043, steel);
  for (const dx of [-0.25, 0.25])
    for (const dz of [-0.18, 0.18])
      part(
        new T.CylinderGeometry(0.067, 0.067, 0.062, 8),
        rubber,
        mx + dx,
        0.07,
        mz + dz,
        new T.Euler(0, 0, Math.PI / 2),
      );
  box(mx, 1.27, mz, 0.79, 0.055, 0.49, iron);
  box(mx, 1.58, mz, 0.73, 0.57, 0.42, pale);
  box(mx - 0.066, 1.59, mz + 0.218, 0.51, 0.38, 0.019, black);
  const traceCanvas = document.createElement('canvas');
  traceCanvas.width = 192;
  traceCanvas.height = 104;
  const cg = traceCanvas.getContext('2d')!;
  cg.fillStyle = '#182820';
  cg.fillRect(0, 0, 192, 104);
  cg.strokeStyle = '#2b3d31';
  cg.lineWidth = 1;
  cg.beginPath();
  for (let x = 0; x < 192; x += 15) {
    cg.moveTo(x, 0);
    cg.lineTo(x, 104);
  }
  for (let y = 0; y < 104; y += 15) {
    cg.moveTo(0, y);
    cg.lineTo(192, y);
  }
  cg.stroke();
  cg.font = '10px monospace';
  cg.fillStyle = '#92b59a';
  cg.fillText('ECG   II', 7, 16);
  cg.font = 'bold 19px monospace';
  cg.fillText('72', 157, 23);
  cg.strokeStyle = '#a0d7a7';
  cg.lineWidth = 2;
  cg.beginPath();
  cg.moveTo(0, 61);
  for (let i = 0; i < 3; i++)
    for (const [x, y] of [
      [3, 61],
      [8, 58],
      [12, 61],
      [21, 61],
      [24, 65],
      [27, 38],
      [30, 76],
      [33, 60],
      [40, 61],
      [45, 52],
      [51, 61],
      [65, 61],
    ])
      cg.lineTo(i * 68 + x, y);
  cg.stroke();
  cg.fillText('~', 9, 93);
  const monitorMap = new T.CanvasTexture(traceCanvas);
  monitorMap.colorSpace = T.SRGBColorSpace;
  const crt = new T.Mesh(
    new T.PlaneGeometry(0.455, 0.31),
    new T.MeshBasicMaterial({ map: monitorMap }),
  );
  crt.position.set(mx - 0.066, 1.59, mz + 0.231);
  scene.add(crt);
  for (let i = 0; i < 4; i++)
    box(
      mx + 0.263,
      1.45 + i * 0.06,
      mz + 0.221,
      0.054,
      0.021,
      0.022,
      i === 3 ? red : black,
    );
  // Bundled cables sag between ceiling brackets, then trail down the monitor stand.
  function cable(coords: T.Vector3[], radius: number) {
    const path = new T.CatmullRomCurve3(coords);
    part(
      new T.TubeGeometry(path, coords.length * 5, radius, 5, false),
      rubber,
      0,
      0,
      0,
    );
  }
  cable(
    [
      v(-2.26, 3.5, 2),
      v(-1.76, 3.01, 0.4),
      v(-1.49, 2.88, -0.9),
      v(-1.53, 3.49, -3.7),
    ],
    0.016,
  );
  cable(
    [
      v(-2.17, 3.5, 2),
      v(-1.61, 3.08, 0.4),
      v(-1.4, 2.96, -0.9),
      v(-1.45, 3.49, -3.7),
    ],
    0.01,
  );
  cable(
    [
      v(mx + 0.26, 1.54, mz - 0.22),
      v(mx + 0.39, 0.62, mz - 0.19),
      v(mx + 0.47, 0.038, mz + 0.2),
      v(1.96, 0.033, -1.02),
      v(2.65, 0.031, -2.2),
      v(2.96, 0.57, -2.4),
    ],
    0.014,
  );

  function cabinet(x: number, z: number) {
    box(x, 0.55, z, 1.14, 1.05, 0.67, pale, true);
    box(x, 1.11, z, 1.23, 0.07, 0.76, iron);
    for (let i = 0; i < 3; i++) {
      box(x, 0.29 + i * 0.3, z + 0.345, 1.04, 0.265, 0.028, tile);
      box(x, 0.34 + i * 0.3, z + 0.381, 0.26, 0.035, 0.06, steel);
    }
  }
  cabinet(-6.9, -3.75);
  cabinet(-2.36, 1.03);
  cabinet(6.6, -12.8);
  function target(id: TargetId, mesh: T.Mesh, label: string) {
    targets.push({ id, mesh, label, position: mesh.position.clone() });
    return mesh;
  }
  function obj(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: T.Material,
  ) {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    return mesh;
  }
  const card = target(
    'card',
    obj(-6.9, 1.165, -3.66, 0.24, 0.025, 0.16, lit(0xdcd3a7)),
    'Take security keycard',
  );
  const badge = obj(-6.96, 1.181, -3.66, 0.05, 0.005, 0.16, red);
  const record = target(
    'record',
    obj(-2.36, 1.158, 1.03, 0.36, 0.018, 0.24, lit(0xabaa8f)),
    'Read patient record',
  );
  record.rotation.y = 0.18;
  const breaker = target(
    'breaker',
    obj(2.89, 1.41, -7.6, 0.24, 0.78, 0.54, iron),
    'Restore ward power',
  );
  box(2.75, 1.41, -7.6, 0.1, 0.38, 0.19, black);
  const lever = obj(2.65, 1.35, -7.6, 0.16, 0.085, 0.28, red);
  label(
    'WARD POWER',
    2.967,
    2.02,
    -7.6,
    1.03,
    0.18,
    '#bab596',
    '#242a22',
    -Math.PI / 2,
  );
  const lampMat = lit(0xff4429);
  box(2.75, 1.68, -7.6, 0.045, 0.07, 0.1, lampMat);
  const bulkZ = -19;
  wall(-2, bulkZ, 2, 0.32);
  wall(2, bulkZ, 2, 0.32);
  box(0, 3.12, bulkZ, 2.04, 1.16, 0.32, plaster);
  const door = obj(0, 1.29, bulkZ, 2.03, 2.58, 0.19, iron);
  const doorBlock = bounds(0, bulkZ, 2.06, 0.25);
  walls.push(doorBlock);
  const lock = target(
    'lock',
    obj(1.29, 1.43, bulkZ + 0.22, 0.26, 0.42, 0.12, black),
    'Access control room',
  );
  const lockLight = obj(1.29, 1.51, bulkZ + 0.29, 0.16, 0.052, 0.012, lampMat);
  label('ISOLATION', 0, 2.98, bulkZ + 0.17, 1.69, 0.26, '#373b31', '#bcc4a9');
  label('EMERGENCY EXIT', 0, 2.92, -23.92, 1.84, 0.24, '#244a35', '#c8f2c4');

  label('ISOLATION  /  B', 0, 2.74, -18.82, 1.36, 0.16, '#2b3029', '#b4c2ac');
  const labDoor = obj(3.12, 1.32, -11, 0.19, 2.64, 1.98, iron);
  const labBlock = bounds(3.12, -11, 0.29, 2.05);
  walls.push(labBlock);
  target(
    'lab',
    obj(2.83, 1.48, -9.72, 0.19, 0.33, 0.22, black),
    'Scan laboratory reader',
  );
  box(2.72, 1.54, -9.72, 0.016, 0.042, 0.13, lit(0xc5ab64));
  label(
    'CARD ACCESS',
    2.959,
    1.9,
    -9.66,
    0.82,
    0.15,
    '#202a24',
    '#e5cc97',
    -Math.PI / 2,
  );
  // The crank, alternator housing and inspection grille distinguish the backup plant.
  box(7.35, 0.59, -10.57, 1.3, 1.18, 1.53, iron, true);
  for (let i = 0; i < 7; i++)
    box(6.68, 0.6, -11.13 + i * 0.17, 0.06, 0.6, 0.058, black);
  rod(v(7.15, 1.37, -10.9), v(7.15, 1.37, -10.2), 0.21, pale);
  target(
    'generator',
    obj(7.04, 1.01, -9.76, 0.38, 0.31, 0.12, red),
    'Engage backup generator',
  );
  label('BACKUP  /  02', 7.35, 0.56, -9.79, 0.82, 0.15, '#b7b398', '#252b22');
  box(-1.98, 0.54, -22.17, 1.55, 1.08, 0.83, pale, true);
  target(
    'console',
    obj(-1.98, 1.32, -22.17, 0.68, 0.47, 0.21, black),
    'Release emergency exit',
  );
  label('EXIT RELEASE', -1.98, 1.35, -22.055, 0.59, 0.13, '#233c32', '#a4d4ac');
  label('CONTROL ROOM', 0, 3.27, -18.82, 1.9, 0.22, '#263c32', '#b7cbbc');
  const exitDoor = obj(0, 1.3, -24.05, 2.13, 2.6, 0.16, pale);
  const exitBlock = bounds(0, -24.05, 2.15, 0.24);
  walls.push(exitBlock);
  for (const [x, z] of [
    [-7.85, -6.96],
    [7.84, -13.34],
    [-2.21, -16.22],
  ]) {
    box(x, 1.09, z, 0.93, 2.18, 0.76, iron, true);
    for (let i = 0; i < 4; i++)
      box(x, 1.79 + i * 0.06, z + 0.39, 0.53, 0.025, 0.018, black);
    target(
      'hide',
      obj(x + 0.24, 1.11, z + 0.4, 0.08, 0.23, 0.07, pale),
      'Hide in linen locker',
    );
    label('LINEN', x, 1.48, z + 0.399, 0.55, 0.13, '#a8ad94', '#252e25');
  }
  // Loss of mains power holds the lab's fire door shut. Starting the generator
  // releases a second route out, away from the noise at the main reader.
  const fireDoor = obj(3.12, 1.32, -13.035, 0.2, 2.64, 1.43, iron);
  const fireBlock = bounds(3.12, -13.035, 0.27, 1.43);
  walls.push(fireBlock);
  box(3.12, 3.25, -13.035, 0.25, 0.9, 1.43, plaster);
  label(
    'FIRE RETURN',
    3.27,
    2.95,
    -13.035,
    1.2,
    0.19,
    '#244a35',
    '#c8f2c4',
    Math.PI / 2,
  );
  const builders = {
    scene,
    walls,
    targets,
    box,
    part,
    floor,
    tile,
    iron,
    pale,
    black,
  };
  const gates = [
    { key: 'lab' as const, mesh: labDoor, block: labBlock, base: 1.32 },
    { key: 'unlocked' as const, mesh: door, block: doorBlock, base: 1.29 },
    { key: 'exit' as const, mesh: exitDoor, block: exitBlock, base: 1.3 },
    { key: 'generator' as const, mesh: fireDoor, block: fireBlock, base: 1.32 },
    buildUpperFloor(1, builders),
    buildUpperFloor(2, builders),
  ];
  const fluorescents: T.MeshBasicMaterial[] = [];
  const warm = new T.PointLight(0xff230d, 58, 14, 2);
  warm.position.set(2.44, 2.58, -1.95);
  scene.add(warm);
  const fill = new T.PointLight(0xcedac3, 41, 18, 2);
  fill.position.set(-0.35, 3.09, -0.24);
  scene.add(fill);
  const end = new T.PointLight(0xb2d3c3, 53, 18, 2);
  end.position.set(0.25, 2.87, -11.3);
  scene.add(end);
  const reserve = new T.PointLight(0xf5512d, 21, 12, 2);
  reserve.position.set(0.4, 2.54, -18);
  scene.add(reserve);
  for (const [x, z] of [
    [-6, -4.7],
    [6, -11],
  ]) {
    const p = new T.PointLight(
      x < 0 ? 0xd6bd89 : 0x8cbcc0,
      x < 0 ? 20 : 24,
      9,
      2,
    );
    p.position.set(x, 2.8, z);
    scene.add(p);
  }
  for (const z of [5.8, -0.5, -6.85, -11.8, -17, -22.8]) {
    box(0, 3.53, z, 1.28, 0.13, 0.44, black);
    const emitter = lit(z === -6.85 ? 0x606855 : 0xd9e6cf);
    fluorescents.push(emitter);
    for (const dz of [-0.12, 0.12])
      rod(v(-0.56, 3.43, z + dz), v(0.56, 3.43, z + dz), 0.032, emitter);
  }
  const alarm = lit(0xff683b);
  for (const z of [-1.95, -8.3, -18]) {
    box(2.91, 2.67, z, 0.17, 0.4, 0.58, black);
    box(2.8, 2.67, z, 0.18, 0.23, 0.39, alarm);
    for (let i = -1; i <= 1; i++)
      box(2.69, 2.67, z + i * 0.12, 0.027, 0.27, 0.018, iron);
  }
  // Specular streaks pooled between tiles are inexpensive proxies for reflected fixtures.
  const rand = seeded(401);
  const stain = solid(0x523a30);
  for (let i = 0; i < 40; i++) {
    const x = (rand() - 0.5) * 1.55 + 1.05,
      z = rand() * 3.4 - 1.9;
    part(
      new T.CircleGeometry(0.014 + rand() * 0.038, 6),
      stain,
      x,
      0.009,
      z,
      new T.Euler(-Math.PI / 2, 0, rand() * 3),
    );
  }
  for (let i = 0; i < 24; i++) {
    const x = (rand() - 0.5) * 5.2,
      z = rand() * 24 - 20;
    if (Math.abs(x) < 0.6 && z > -2) continue;
    const geo = new T.BoxGeometry(
      0.14 + rand() * 0.13,
      0.006,
      0.13 + rand() * 0.11,
    );
    part(geo, pale, x, 0.009, z, new T.Euler(0, rand() * 3, 0));
  }
  const details = dressWard({
    scene,
    targets,
    part,
    box,
    rod,
    iron,
    pale,
    steel,
    black,
    rubber,
    red,
  });
  const surgery = new T.SpotLight(0xffe3b8, 43, 7, 0.61, 0.64, 1.6);
  surgery.position.set(1.06, 2.4, -0.31);
  surgery.target.position.set(0.85, 0.55, 0.46);
  surgery.castShadow = true;
  surgery.shadow.mapSize.set(512, 512);
  surgery.shadow.bias = -0.0008;
  surgery.shadow.autoUpdate = false;
  surgery.shadow.needsUpdate = true;
  scene.add(surgery, surgery.target);
  function flushGeometry() {
    for (const [mat, geos] of batches) {
      const geo = mergeGeometries(geos);
      const mesh = new T.Mesh(geo, mat);
      mesh.castShadow = !(mat instanceof T.MeshBasicMaterial);
      mesh.receiveShadow = true;
      scene.add(mesh);
      geos.forEach((g) => g.dispose());
    }
    batches.clear();
  }
  flushGeometry();
  const first = scene.children.length;
  const maintenance = buildMaintenance(builders);
  flushGeometry();
  const basementGroup = new T.Group();
  basementGroup.add(...scene.children.slice(first));
  scene.add(basementGroup);
  basementGroup.visible = false;
  const finalStart = scene.children.length;
  const sector = buildFinalSector(builders, levels[4].offset);
  flushGeometry();
  const finalGroup = new T.Group();
  finalGroup.add(...scene.children.slice(finalStart));
  scene.add(finalGroup);
  finalGroup.visible = false;
  const outside = exterior(scene);
  return {
    maintenance,
    basementGroup,
    sector,
    finalGroup,
    outside,
    setLevelLighting(level: Level) {
      basementGroup.visible = level === 3;
      finalGroup.visible = level === 4;
      outside.yard.visible = outside.hands.visible = false;
      const offset = levels[level].offset;
      const fog = scene.fog as T.FogExp2;
      fog.color.setHex(level === 3 ? 0x111a1b : 0x27332e);
      fog.density = level === 3 ? 0.068 : 0.054;
      fill.position.set(-0.35, 3.09, offset - 0.24);
      end.position.set(0.25, 2.87, offset - 11.3);
      warm.position.set(
        level === 1 ? 4.0 : 2.44,
        2.58,
        offset - (level === 0 ? 1.95 : 6),
      );
      warm.color.setHex(
        [0xff230d, 0x8dd5c4, 0xffa965, 0xb9432f, 0xc5bc92][level],
      );
      if (level === 4) {
        fill.position.set(0, 4.4, offset - 34.8);
        fill.color.setHex(0xc5dad2);
        warm.position.set(10.5, 3.12, offset - 21);
        warm.color.setHex(0xac564e);
        end.position.set(-10, 3.18, offset - 13);
        fog.color.setHex(0x23312e);
        fog.density = 0.038;
      } else fill.color.setHex(0xcedac3);
      if (level === 3) {
        warm.position.set(0, 2.45, offset - 7.2);
        end.position.set(-9.2, 2.72, offset - 30.8);
        fill.position.set(8.2, 2.47, offset - 4.4);
      }
    },
    walls,
    details,
    surgery,
    crt,
    gates: [...gates, maintenance.gate],
    targets,
    door,
    doorBlock,
    card,
    badge,
    breaker,
    lock,
    lockLight,
    lever,
    fill,
    end,
    fluorescents,
    warm,
  };
}
export type Facility = ReturnType<typeof buildFacility>;
