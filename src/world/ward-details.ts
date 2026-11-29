import * as T from 'three';
import { canvasTexture, seeded, sign } from './surfaces';
import type { Target } from './facility';

type Material = T.Material;
interface Workshop {
  scene: T.Scene;
  targets: Target[];
  part: (
    geo: T.BufferGeometry,
    mat: Material,
    x: number,
    y: number,
    z: number,
    rot?: T.Euler,
  ) => void;
  box: (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: Material,
    block?: boolean,
  ) => void;
  rod: (
    a: T.Vector3,
    b: T.Vector3,
    r: number,
    mat: Material,
    segments?: number,
  ) => void;
  iron: Material;
  pale: Material;
  steel: Material;
  black: Material;
  rubber: Material;
  red: Material;
}
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

// Painted diagnostic plates are generated once. No network fonts or image assets.
function film(kind: 'radiograph' | 'chart' | 'security' | 'warning') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const g = c.getContext('2d')!,
    r = seeded(448);
  const paper = kind === 'chart' || kind === 'warning';
  g.fillStyle = paper ? '#b8b39a' : '#172c2b';
  g.fillRect(0, 0, 256, 320);
  g.fillStyle = paper ? '#443c32' : '#a8c9b0';
  g.font = 'bold 13px monospace';
  g.fillText(
    {
      radiograph: 'RAD   /   ANTERIOR',
      chart: 'POST-ARREST RECORD',
      security: 'SECURITY   B-04',
      warning: 'BIOCONTAINMENT',
    }[kind],
    13,
    23,
  );
  g.fillRect(12, 31, 230, 2);
  if (kind === 'radiograph') {
    const glow = g.createRadialGradient(129, 150, 8, 129, 150, 125);
    glow.addColorStop(0, '#577871');
    glow.addColorStop(1, '#152523');
    g.fillStyle = glow;
    g.fillRect(12, 44, 232, 231);
    for (const side of [-1, 1]) {
      g.fillStyle = '#213b39';
      g.beginPath();
      g.ellipse(127 + side * 34, 148, 31, 85, side * 0.14, 0, Math.PI * 2);
      g.fill();
      for (let i = 0; i < 11; i++) {
        const y = 65 + 12 * i,
          w = 42 + 24 * Math.sin(i * 0.28);
        g.lineWidth = 3.8;
        g.strokeStyle = 'rgba(181,204,180,.56)';
        g.beginPath();
        g.moveTo(128 + side * 5, y);
        g.bezierCurveTo(
          128 + side * w,
          y - 9,
          128 + side * (w + 22),
          y + 14,
          128 + side * 13,
          y + 34,
        );
        g.stroke();
      }
    }
    for (let i = 0; i < 24; i++) {
      g.fillStyle = 'rgba(185,203,174,.55)';
      g.fillRect(124 + Math.sin(i * 0.25) * 2, 59 + i * 8, 8, 6);
    }
    g.fillStyle = '#b5c9af';
    g.fillText('L', 221, 67);
    g.fillText('017  /  SERIAL STUDY', 13, 295);
  } else if (kind === 'warning') {
    g.fillStyle = '#843f31';
    g.fillRect(14, 46, 228, 91);
    g.fillStyle = '#d7cfb3';
    g.font = 'bold 45px sans-serif';
    g.fillText('HOLD', 25, 107);
    g.fillStyle = '#433e32';
    g.font = 'bold 16px monospace';
    ['PULSE PRESENT', 'DO NOT TRANSFER', 'AWAIT SECOND TRACE'].forEach((s, i) =>
      g.fillText(s, 17, 170 + 32 * i),
    );
  } else {
    for (let i = 0; i < 7; i++) {
      g.fillRect(15, 54 + i * 23, 38 + r() * 71, 2);
      g.fillRect(136, 54 + i * 23, 20 + r() * 65, 2);
    }
    g.strokeStyle = paper ? '#884c40' : '#8db9a2';
    g.beginPath();
    for (let x = 14; x < 242; x++) {
      const u = x % 42;
      g.lineTo(
        x,
        248 + (u === 25 ? -29 : u === 27 ? 17 : Math.sin(x * 0.42) * 2),
      );
    }
    g.stroke();
    g.fillText(
      kind === 'chart' ? 'CYCLE  /  04' : 'INPUT 02  /  NO RETURN',
      15,
      295,
    );
  }
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = r() > 0.6 ? '#171d1620' : '#c5c9b315';
    g.fillRect(r() * 256, r() * 320, 1 + r() * 2, 1);
  }
  const map = canvasTexture(c);
  map.magFilter = T.NearestFilter;
  return new T.MeshBasicMaterial({ map, color: paper ? 0x9d9d89 : 0xe4ead5 });
}

export function dressWard(w: Workshop) {
  const { box, part, rod, scene, iron, pale, steel, rubber, black, red } = w;
  const brass = new T.MeshStandardMaterial({
    color: 0x83765b,
    roughness: 0.81,
  });
  const ceramic = new T.MeshStandardMaterial({
    color: 0xaab1a1,
    roughness: 0.65,
    flatShading: true,
  });
  const lampGlass = new T.MeshBasicMaterial({ color: 0xf4edd3 }),
    navLight = new T.MeshBasicMaterial({ color: 0x87b09d });
  const chart = film('chart'),
    rad = film('radiograph'),
    warning = film('warning'),
    security = film('security');
  function plate(
    mat: Material,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    angle = 0,
  ) {
    const m = new T.Mesh(new T.PlaneGeometry(width, height), mat);
    m.position.set(x, y, z);
    m.rotation.y = angle;
    scene.add(m);
    return m;
  }
  function tag(
    s: string,
    x: number,
    y: number,
    z: number,
    width: number,
    h: number,
    rot = 0,
  ) {
    const m = sign(s, width, h, '#343e36', '#c8c7a8');
    m.position.set(x, y, z);
    m.rotation.y = rot;
    scene.add(m);
    return m;
  }
  function evidence(mesh: T.Mesh, label: string, entry: string, echo: string) {
    w.targets.push({
      id: 'record',
      mesh,
      label,
      position: mesh.position.clone(),
      entry,
      echo,
    });
  }
  // Counterweighted surgical light. Its five porcelain reflectors face the table.
  rod(v(2.13, 3.67, -1.05), v(2.13, 3.13, -1.05), 0.083, iron);
  rod(v(2.13, 3.12, -1.05), v(1.62, 2.91, -0.62), 0.07, pale);
  rod(v(1.62, 2.91, -0.62), v(1.12, 2.67, -0.43), 0.053, steel);
  const hub = v(1.1, 2.56, -0.39),
    tilt = new T.Euler(-0.69, 0.08, -0.13);
  function lampPart(
    geo: T.BufferGeometry,
    mat: Material,
    x: number,
    y: number,
    z: number,
  ) {
    const p = v(x, y, z).applyEuler(tilt).add(hub);
    part(geo, mat, p.x, p.y, p.z, tilt);
  }
  lampPart(new T.CylinderGeometry(0.39, 0.49, 0.14, 12), ceramic, 0, 0, 0);
  lampPart(new T.CylinderGeometry(0.476, 0.465, 0.033, 12), iron, 0, -0.085, 0);
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5,
      x = 0.278 * Math.sin(a),
      z = 0.278 * Math.cos(a);
    lampPart(
      new T.CylinderGeometry(0.154, 0.144, 0.036, 10),
      brass,
      x,
      -0.113,
      z,
    );
    lampPart(
      new T.CylinderGeometry(0.13, 0.102, 0.035, 10),
      i === 2 ? brass : lampGlass,
      x,
      -0.137,
      z,
    );
    lampPart(
      new T.CylinderGeometry(0.046, 0.041, 0.012, 10),
      ceramic,
      x,
      -0.159,
      z,
    );
    lampPart(
      new T.CylinderGeometry(0.018, 0.016, 0.019, 8),
      brass,
      x,
      -0.17,
      z,
    );
  }
  lampPart(new T.CylinderGeometry(0.045, 0.051, 0.18, 8), rubber, 0, -0.16, 0);
  // Torn, pleated privacy curtain pulled against the rail beside the theatre.
  rod(v(2.68, 3.17, -3.08), v(2.68, 3.17, 0.38), 0.028, steel);
  const curtain = new T.PlaneGeometry(1, 1, 26, 7),
    verts = curtain.attributes.position;
  for (let i = 0; i < verts.count; i++) {
    const u = verts.getX(i) + 0.5,
      t = verts.getY(i) + 0.5;
    verts.setXYZ(
      i,
      0.107 * Math.sin(u * 48) + 0.04 * (1 - t),
      0.42 +
        t * 2.57 +
        (1 - t) *
          (0.12 * Math.sin(u * 24) + 0.38 * Math.pow(Math.sin(u * 8), 16)),
      -1.78 * u,
    );
  }
  curtain.computeVertexNormals();
  const drape = new T.MeshStandardMaterial({
    color: 0x77887c,
    side: T.DoubleSide,
    flatShading: true,
    roughness: 1,
  });
  part(curtain, drape, 2.73, 0, -0.92);
  for (let i = 0; i < 8; i++)
    rod(
      v(2.7, 3, -0.92 - i * 0.24),
      v(2.68, 3.17, -0.92 - i * 0.24),
      0.009,
      iron,
    );
  for (const z of [0.39, -0.62]) {
    box(0.91, 1.11, z, 1.05, 0.035, 0.072, brass);
    box(0.373, 1.018, z, 0.024, 0.19, 0.078, brass);
    box(0.368, 0.936, z, 0.032, 0.037, 0.084, steel);
  }
  // A bowed rail and an unfastened restraint on the recovery bed.
  rod(v(-7.03, 0.92, -6.9), v(-7.1, 0.71, -6.3), 0.022, brass);
  rod(v(-7.1, 0.71, -6.3), v(-7.04, 0.91, -5.75), 0.021, steel);
  // Wall-mounted diagnostic light boxes and records stay outside the walking lane.
  for (const [side, x, z] of [
    [1, 2.98, -3.56],
    [-1, -8.57, -4.31],
  ]) {
    box(x, 2.15, z, 0.1, 1.08, 1.43, iron);
    for (const off of [-0.325, 0.325])
      plate(
        rad,
        x - side * 0.062,
        2.15,
        z + off,
        0.6,
        0.88,
        (-side * Math.PI) / 2,
      );
  }
  const note = plate(chart, -8.49, 1.79, -2.9, 0.35, 0.45, Math.PI / 2);
  evidence(
    note,
    'Read recovery chart',
    'Recovery 01 · Both wrists carry 0017. The second patient asked for the first patient’s coat.',
    'Recovery 01 · Handwriting comparison complete. Both signatures are yours.',
  );
  for (const z of [-2.6, -10.4, -16.6]) {
    box(-2.49, 3.34, z, 1.0, 0.34, 0.61, iron);
    for (let j = 0; j < 9; j++)
      box(-2.88 + j * 0.097, 3.16, z, 0.043, 0.028, 0.52, black);
  }
  // The control rack remains inside the Phase 2 divider's original footprint.
  const tankZ = -11;
  box(5.58, 1.07, tankZ, 0.24, 2.14, 2.05, iron, true);
  for (let i = 0; i < 10; i++)
    box(5.444, 1.03, tankZ - 0.79 + i * 0.17, 0.034, 1.31, 0.064, black);
  tag('PRESSURE MANIFOLD', 5.44, 1.91, tankZ, 1.43, 0.17, -Math.PI / 2);
  const cellLog = plate(warning, 5.711, 1.58, tankZ, 0.53, 0.69, Math.PI / 2);
  // The equipment well behind the glass has physical depth and real parallax.
  box(10.4, 1.86, -11, 0.18, 3.72, 5.3, black);
  box(9.53, 0.35, -11, 1.9, 0.16, 5.2, iron);
  box(9.53, 3.14, -11, 1.9, 0.15, 5.2, iron);
  for (const z of [-13.55, -8.45]) box(9.54, 1.76, z, 1.84, 2.87, 0.16, iron);
  const glassMat = new T.MeshBasicMaterial({
    color: 0x6baca6,
    transparent: true,
    opacity: 0.072,
    depthWrite: false,
  });
  plate(glassMat, 8.645, 1.9, -11, 5.2, 2.23, -Math.PI / 2);
  for (const z of [-13.5, -11.16, -8.5])
    box(8.65, 1.9, z, 0.12, 2.26, 0.06, iron);
  for (const y of [0.79, 2.96]) box(8.64, y, -11, 0.13, 0.08, 5.22, brass);
  const liquid = new T.MeshBasicMaterial({
    color: 0x56938c,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  for (const z of [-12.12, -9.82]) {
    const x = 9.48;
    for (const y of [0.66, 0.85, 2.65, 2.8]) {
      part(new T.CylinderGeometry(0.64, 0.66, 0.13, 14), iron, x, y, z);
      part(
        new T.CylinderGeometry(0.58, 0.58, 0.038, 14),
        navLight,
        x,
        y + 0.07,
        z,
      );
    }
    part(
      new T.CylinderGeometry(0.565, 0.565, 1.82, 14, 1, true),
      liquid,
      x,
      1.75,
      z,
    );
    for (let j = 0; j < 5; j++) {
      const a = ((j + 0.5) * 2 * Math.PI) / 5;
      rod(
        v(x + 0.605 * Math.cos(a), 0.82, z + 0.605 * Math.sin(a)),
        v(x + 0.605 * Math.cos(a), 2.7, z + 0.605 * Math.sin(a)),
        0.025,
        steel,
      );
    }
    rod(v(x, 2.84, z), v(x + 0.74, 3.04, z), 0.095, iron);
    box(10.28, 1.76, z, 0.035, 1.72, 0.11, navLight);
  }
  tag('PERFUSION  /  000', 8.574, 0.54, -9.82, 1.37, 0.15, -Math.PI / 2);
  tag('RESERVE  /  017', 8.574, 0.54, -12.12, 1.37, 0.15, -Math.PI / 2);
  evidence(
    cellLog,
    'Inspect containment order',
    'Containment order · The carrier body retains motor functions lost by the donor. Keep them on separate circuits.',
    'Addendum · Carrier gait now matches your admission footage.',
  );
  // Security desk: a cracked second CRT, patch bay, tape reels and a faded duty log.
  box(-2.57, 1.35, -22.28, 0.45, 0.44, 0.38, iron);
  plate(security, -2.57, 1.35, -22.077, 0.36, 0.32);
  for (let i = 0; i < 3; i++)
    rod(
      v(-2.59, 1.39, -22.068),
      v(-2.52 + i * 0.029, 1.48 - i * 0.054, -22.067),
      0.004,
      black,
    );
  box(-1.97, 1.106, -21.86, 0.59, 0.04, 0.15, black);
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 9; i++)
      box(
        -2.22 + i * 0.06,
        1.135,
        -21.91 + j * 0.042,
        0.043,
        0.016,
        0.025,
        pale,
      );
  const duty = plate(security, -2.92, 1.85, -21.31, 0.48, 0.57, Math.PI / 2);
  evidence(
    duty,
    'Read security transmission',
    'Last transmission · Zero stopped outside theatre four. On the camera it was mouthing your patient number.',
    'Last transmission · The exit reader logged one heartbeat. Two bodies crossed the line.',
  );
  // Vent grilles and floor markings carry reflected light through a blackout.
  for (const [x, z] of [
    [-5.8, -9],
    [-5.8, -12.35],
    [-0.1, -15.9],
    [0.16, -20.3],
  ]) {
    box(x, 0.012, z, 0.78, 0.015, 0.47, iron);
    for (let i = 0; i < 8; i++)
      box(x - 0.31 + i * 0.09, 0.024, z, 0.036, 0.012, 0.38, black);
  }
  for (const z of [-3.0, -6.9, -9.2, -15.95, -18.45, -22.9]) {
    for (const x of [-2.76, 2.76])
      box(x, 0.035, z, 0.23, 0.015, 0.063, navLight);
  }
  // Portable instruments hang from the supply wall instead of extending into doors.
  for (let i = 0; i < 5; i++) {
    const x = -3.88 - i * 0.75;
    box(x, 2.01, -1.76, 0.65, 0.85, 0.15, pale);
    box(x + 0.22, 1.96, -1.665, 0.026, 0.17, 0.035, steel);
  }
  // A bent stainless kidney tray and clamps on the operating cabinet.
  box(-2.03, 1.173, 0.94, 0.37, 0.02, 0.22, steel);
  for (const x of [-2.2, -1.86]) box(x, 1.19, 0.94, 0.02, 0.035, 0.22, pale);
  for (const z of [0.84, 1.04]) box(-2.03, 1.19, z, 0.34, 0.035, 0.019, pale);
  for (const dz of [-0.035, 0.035]) {
    rod(v(-2.16, 1.2, 0.94 + dz), v(-1.93, 1.2, 0.96 + dz * 0.3), 0.009, steel);
    part(
      new T.TorusGeometry(0.03, 0.006, 5, 10),
      steel,
      -2.17,
      1.2,
      0.94 + dz,
      new T.Euler(Math.PI / 2, 0, 0),
    );
  }
  for (const [x, z] of [
    [-7.24, -3.6],
    [-6.63, -3.81],
  ]) {
    const page = plate(chart, x, 1.158, z, 0.21, 0.28);
    page.rotation.set(-Math.PI / 2, 0, x);
  }
  const safety = plate(warning, -1.49, 1.46, -9.319, 0.31, 0.41);
  safety.rotation.z = 0.045;
  for (const x of [-1.88, -0.51]) box(x, 1.04, -9.3, 0.047, 1.96, 0.035, iron);
  // Dried wheel tracks and wiped blood at the table, painted into one reusable decal.
  const dirt = document.createElement('canvas');
  dirt.width = 192;
  dirt.height = 320;
  const stain = dirt.getContext('2d')!,
    smear = seeded(91);
  for (let i = 0; i < 1500; i++) {
    const y = (smear() + smear() + smear()) * 62 + 41,
      x = 88 + Math.sin(y * 0.031) * 13 + (smear() + smear() - 1) * 62;
    stain.fillStyle = 'rgba(68,38,27,' + (0.07 + smear() * 0.21) + ')';
    stain.fillRect(x, y, 1 + smear() * 4, 2 + smear() * 19);
  }
  for (let i = 0; i < 160; i++) {
    const y = smear() * 290;
    stain.fillStyle = '#39292045';
    stain.fillRect(33 + y * 0.09, y, 2, smear() * 8);
  }
  const decal = plate(
    new T.MeshBasicMaterial({
      map: canvasTexture(dirt),
      transparent: true,
      depthWrite: false,
    }),
    0.68,
    0.022,
    0.93,
    1.5,
    3.0,
  );
  decal.rotation.x = -Math.PI / 2;
  const silhouette = new T.Group(),
    shadowMat = new T.MeshBasicMaterial({ color: 0x22352e });
  for (const [y, z, h, wid] of [
    [1.92, 0, 0.17, 0.105],
    [1.53, 0, 0.29, 0.19],
    [1.32, -0.22, 0.28, 0.052],
    [1.3, 0.22, 0.29, 0.042],
    [0.98, -0.09, 0.23, 0.052],
    [0.98, 0.09, 0.24, 0.049],
  ]) {
    const m = new T.Mesh(new T.SphereGeometry(1, 7, 5), shadowMat);
    m.scale.set(wid * 0.72, h, wid);
    m.position.set(9.47 + Math.sin(y) * 0.1, y + 0.11, -9.82 + z);
    silhouette.add(m);
  }
  scene.add(silhouette);
  silhouette.visible = false;
  return { silhouette, lampGlass };
}
