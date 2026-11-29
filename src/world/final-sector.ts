import * as T from 'three';
import { firstBus } from './first-bus';
import { bounds } from '../player/collision';
import type { Builders } from './upper-floors';
import type { TargetId } from './facility';
import { canvasTexture, seeded, sign } from './surfaces';
import { diagnoses } from '../game/final-chapter';

export function buildFinalSector(b: Builders, offset: number) {
  const { scene, iron, pale, tile, black } = b;
  const glow = (color: number) => new T.MeshBasicMaterial({ color });
  const ivory = glow(0xd4d6bd),
    teal = glow(0x79c5b3),
    red = glow(0xc45349);
  const pulse = glow(0xdf776b),
    shell = new T.MeshStandardMaterial({
      color: 0x939b8e,
      roughness: 0.56,
      metalness: 0.37,
    });
  const glass = new T.MeshStandardMaterial({
    color: 0x589c90,
    transparent: true,
    opacity: 0.19,
    roughness: 0.24,
    metalness: 0.21,
    depthWrite: false,
  });
  const box = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: T.Material,
    solid = false,
  ) => b.box(x, y, offset + z, w, h, d, m, solid);
  function mesh(
    geo: T.BufferGeometry,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
  ) {
    const obj = new T.Mesh(geo, mat);
    obj.position.set(x, y, offset + z);
    scene.add(obj);
    return obj;
  }
  function plate(
    text: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    yaw = 0,
    ink = '#e2e1cc',
  ) {
    const m = sign(text, w, h, '#202a29', ink);
    m.position.set(x, y, offset + z);
    m.rotation.y = yaw;
    scene.add(m);
    return m;
  }
  function target(
    id: TargetId,
    m: T.Mesh,
    label: string,
    entry?: string,
    echo?: string,
  ) {
    b.targets.push({
      id,
      mesh: m,
      position: m.position.clone(),
      label,
      entry,
      echo,
    });
    return m;
  }
  function cabinet(
    id: TargetId,
    text: string,
    x: number,
    z: number,
    label: string,
  ) {
    box(x, 0.69, z - 0.18, 1.65, 1.38, 0.68, iron, true);
    box(x, 1.4, z - 0.17, 1.78, 0.08, 0.78, pale);
    box(x, 1.69, z - 0.2, 1.44, 0.62, 0.12, black);
    return target(id, plate(text, x, 1.71, z - 0.125, 1.32, 0.38), label);
  }
  function cylinder(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    mat: T.Material,
  ) {
    b.part(new T.CylinderGeometry(r, r, h, 12), mat, x, y, offset + z);
  }
  function wire(points: number[][], r: number, material: T.Material) {
    const curve = new T.CatmullRomCurve3(
      points.map(([x, y, z]) => new T.Vector3(x, y, z)),
    );
    b.part(new T.TubeGeometry(curve, 16, r, 5, false), material, 0, 0, offset);
  }

  box(0, -0.12, -20, 32, 0.24, 47, b.floor);
  box(0, 5.6, -20, 32, 0.2, 47, iron);
  for (const x of [-16, 16]) box(x, 2.78, -20, 0.22, 5.56, 47, tile, true);
  for (const z of [3.4, -43.4]) box(0, 2.78, z, 32, 5.56, 0.22, tile, true);
  // The three cross-passages let a survivor change wings without doubling back.
  for (const side of [-1, 1]) {
    for (const [near, far] of [
      [2, -3.5],
      [-8, -14.5],
      [-19.4, -24],
      [-28.6, -34],
    ]) {
      box(side * 5, 1.89, (near + far) / 2, 0.26, 3.78, near - far, pale, true);
      box(side * 5, 1.05, (near + far) / 2, 0.28, 0.12, near - far, teal);
    }
    for (const z of [-12, -26]) {
      box(side * 8, 1.86, z, 5.8, 3.72, 0.22, tile, true);
      box(side * 14.95, 1.86, z, 2.1, 3.72, 0.22, tile, true);
      box(side * 12.38, 3.23, z, 3.03, 0.65, 0.28, iron);
    }
    for (const z of [-5, -16, -28, -39]) {
      box(side * 15.72, 2.12, z, 0.19, 4.15, 0.5, iron);
      box(side * 15.56, 2.1, z, 0.09, 2.34, 0.11, ivory);
    }
    for (const x of [3.68, 12.4])
      box(side * x, 0.018, -19, 0.07, 0.03, 43, side < 0 ? teal : ivory);
  }
  // Elevator cab, evacuation hatch and interlocking striped threshold.
  for (const x of [-1.1, 1.1]) box(x, 1.31, 3.19, 2.13, 2.62, 0.18, iron);
  plate('05   /   CENTRAL AUTHORITY', 0, 2.93, 3.19, 3.86, 0.36, Math.PI);
  const hatchLeaves = [6.72, 8.28].map((x) =>
    mesh(new T.BoxGeometry(1.51, 2.92, 0.19), shell, x, 1.46, 3.15),
  );
  target(
    'exitBar',
    plate('PULL   /   SURFACE', 7.5, 1.31, 3.01, 2.62, 0.28, Math.PI),
    'Pull the emergency exit bar',
  );
  plate('SOUTH   /   STREET ACCESS', 7.5, 3.04, 3.03, 3.1, 0.28, Math.PI);
  for (const z of [-3, -15, -27]) {
    box(0, 3.44, z, 9.8, 0.46, 0.31, iron);
    const legend =
      z === -3
        ? '← OBSERVATION     COMMAND →'
        : z === -15
          ? '← ASSAY LAB     CELL 00 →'
          : 'NORTH     /     RESURRECTION CONTROL';
    plate(legend, 0, 3.45, z + 0.169, 5, 0.32);
    plate('SOUTH   /   EVACUATION', 0, 3.45, z - 0.169, 3.9, 0.3, Math.PI);
  }
  cabinet(
    'command',
    'SIGN IN   /   WARD CREDENTIAL',
    10.7,
    -5.9,
    'Authenticate at central command',
  );
  for (const x of [8.42, 13]) {
    box(x, 0.64, -6.31, 1.8, 1.24, 0.8, iron, true);
    for (const y of [0.5, 0.86, 1.12])
      box(x, y, -5.89, 1.53, 0.04, 0.06, black);
    box(x, 1.8, -6.42, 1.74, 0.86, 0.11, black);
    for (let i = 0; i < 4; i++)
      box(
        x - 0.23 + i * 0.1,
        1.77 + i * 0.065,
        -6.35,
        0.75 - i * 0.16,
        0.025,
        0.01,
        teal,
      );
  }
  cabinet(
    'archive',
    'PAIRING ARCHIVE   /   00 : 17',
    -10.4,
    -7.5,
    'Decode the paired implant transcript',
  );
  for (const x of [-13.9, -7.7]) {
    box(x, 0.53, -6.8, 1.04, 1.02, 0.72, black, true);
    box(x, 0.92, -7.09, 0.98, 0.89, 0.14, shell);
  }
  const dossier = plate(
    'NIGHT SHIFT   /   PERSONAL EFFECTS',
    -10.35,
    1.62,
    -9.9,
    2,
    0.36,
  );
  target(
    'record',
    dossier,
    'Read the property envelope',
    'One brass house key. Two bus tickets. A note in pencil: “Please call my sister when I wake up.”',
    'The contact number has been crossed out. Your ward number is written underneath.',
  );
  const labX = -11.6,
    labZ = -22.8;
  box(labX, 0.54, labZ, 2.8, 1.08, 1.12, pale, true);
  box(labX, 1.12, labZ, 2.9, 0.1, 1.23, black);
  const card = mesh(
    new T.BoxGeometry(0.52, 0.075, 0.33),
    ivory,
    labX,
    1.29,
    labZ + 0.53,
  );
  card.rotation.x = 0.34;
  target('master', card, 'Take the master security card');
  plate('MASTER CLEARANCE   /   ASSAY', labX, 0.76, labZ + 0.575, 2.35, 0.26);
  for (const x of [-14.1, -8.3])
    for (const z of [-21.8, -24.4]) {
      cylinder(x, 0.48, z, 0.51, 0.96, iron);
      cylinder(x, 1.35, z, 0.37, 0.87, glass);
      cylinder(x, 1.85, z, 0.43, 0.12, pale);
      cylinder(x, 1.24, z, 0.12, 0.63, teal);
      b.walls.push(bounds(x, offset + z, 1.02, 1.02, 1.93));
    }
  function tank(x: number, z: number, r: number, damaged = false) {
    cylinder(x, 0.21, z, r + 0.18, 0.42, iron);
    cylinder(x, 3.04, z, r + 0.12, 0.27, shell);
    const tube = new T.CylinderGeometry(
      r,
      r,
      2.66,
      16,
      1,
      true,
      damaged ? 0.8 : 0,
      damaged ? 5.0 : Math.PI * 2,
    );
    b.part(tube, glass, x, 1.69, offset + z);
    for (const a of [-2.25, -0.72, 0.77, 2.34])
      box(
        x + Math.sin(a) * r,
        1.64,
        z + Math.cos(a) * r,
        0.11,
        2.85,
        0.12,
        pale,
      );
    b.walls.push(bounds(x, offset + z, 2 * r, 2 * r, 3.2));
  }
  tank(11, -21.6, 1.48, true);
  box(11, 1.14, -21.62, 0.78, 1.76, 0.18, black);
  for (const y of [0.77, 1.63]) box(11, y, -21.46, 1.06, 0.12, 0.14, ivory);
  cabinet(
    'cellLog',
    'FIRST ADMISSION   /   00',
    8.45,
    -19.45,
    'Open Patient Zero’s admission file',
  );
  const mirror = plate(
    'OBSERVATION   /   LIVE',
    13.87,
    2.48,
    -23.8,
    2.08,
    0.26,
  );
  box(mirror.position.x, 1.37, -23.85, 2.32, 1.94, 0.12, black);

  // Personal effects laid beneath the original restraint chair.
  box(11.17, 0.064, -20.82, 0.31, 0.035, 0.16, ivory);
  box(11.0, 0.085, -20.73, 0.26, 0.027, 0.14, pale);
  plate('00   /   ADMITTED AS STAFF', 11, 2.84, -23.14, 2.76, 0.25);
  // Observation has a saline rail and two abandoned viewing seats.
  for (const x of [-13.9, -7.7]) {
    box(x, 0.48, -6.01, 0.95, 0.12, 0.59, shell);
    cylinder(x, 0.25, -6.01, 0.105, 0.45, iron);
    box(x, 1.08, -6.34, 0.96, 0.69, 0.095, iron);
  }
  // The wall screens share a graphite frame and ceramic cable raceways.
  for (const x of [7.5, 13.9]) {
    box(x, 1.85, -7.14, 0.14, 3.6, 0.16, shell);
    for (let i = 0; i < 6; i++)
      box(x + 0.24, 0.46 + i * 0.41, -7.13, 0.44, 0.06, 0.15, pale);
  }
  plate('COMMAND  /  SHIFT 03', 10.7, 2.71, -6.47, 2.85, 0.32);
  for (const x of [-2.8, 2.8]) {
    box(x, 0.85, -1.13, 0.77, 0.1, 1.56, pale, true);
    cylinder(x, 0.43, -1.13, 0.11, 0.81, iron);
  }

  // Suspension crown, perfusion table and five visible return circuits.
  const coreZ = -37.8;
  cylinder(0, 0.2, coreZ, 2.62, 0.4, iron);
  cylinder(0, 0.49, coreZ, 2.24, 0.18, shell);
  box(0, 1.22, coreZ, 1.14, 0.22, 2.22, pale, true);
  box(0, 0.77, coreZ, 0.47, 0.73, 1.2, iron);
  b.walls.push(bounds(0, offset + coreZ, 4.9, 4.9, 1.46));
  for (const [r, y] of [
    [2.17, 3.16],
    [2.66, 4.13],
    [1.36, 3.61],
  ]) {
    b.part(
      new T.TorusGeometry(r, 0.13, 6, 28),
      shell,
      0,
      y,
      offset + coreZ,
      new T.Euler(Math.PI / 2, 0, 0),
    );
    b.part(
      new T.TorusGeometry(r, 0.041, 5, 28),
      pulse,
      0,
      y - 0.14,
      offset + coreZ,
      new T.Euler(Math.PI / 2, 0, 0),
    );
  }
  for (let i = 0; i < 8; i++) {
    const theta = (i * Math.PI) / 4,
      x = Math.cos(theta),
      z = Math.sin(theta);
    box(x * 2.45, 4.83, coreZ + z * 2.45, 0.075, 1.36, 0.075, iron);
    wire(
      [
        [x * 2.1, 3.16, coreZ + z * 2.1],
        [x * 1.59, 2.36, coreZ + z * 1.59],
        [x * 0.78, 2.17, coreZ + z * 0.78],
        [x * 0.42, 1.34, coreZ + z * 0.85],
      ],
      i % 2 ? 0.053 : 0.038,
      i % 2 ? black : pulse,
    );
  }
  for (const s of [-1, 1]) {
    tank(s * 5.3, -39.4, 1.02, s < 0);
    box(s * 3.7, 3.09, -42.98, 5.27, 2.13, 0.23, black);
    for (let i = 0; i < 3; i++) {
      const pts = [
        [-2.35, 0],
        [-1.01, 0],
        [-0.77, 0.11],
        [-0.53, -0.12],
        [-0.35, 0.46],
        [-0.19, -0.26],
        [0.06, 0.04],
        [0.36, 0.02],
        [0.62, 0.14],
        [0.92, 0],
        [2.31, 0],
      ];
      const line = pts.map(
        ([x, y]) => new T.Vector3(x + s * 3.7, y + 2.46 + i * 0.6, -42.83),
      );
      b.part(
        new T.TubeGeometry(new T.CatmullRomCurve3(line), 32, 0.024, 4, false),
        i === 1 ? pulse : teal,
        0,
        0,
        offset,
      );
    }
  }
  plate(
    'PROJECT HEARTBEAT     /     RETURN ENGINE',
    0,
    4.92,
    -43.17,
    7.3,
    0.43,
  );
  for (const side of [-1, 1]) {
    // Splayed ribs carry the overhead ring into the return gallery.
    for (const z of [-41.4, -36.8]) {
      const x = side * 4.9;
      box(x, 0.22, z, 0.74, 0.44, 0.81, iron, true);
      wire(
        [
          [x, 0.43, z],
          [x, 3.31, z],
          [side * 4.39, 4.45, z],
          [side * 2.7, 5.32, z],
        ],
        0.13,
        pale,
      );
      wire(
        [
          [x + side * 0.17, 0.55, z],
          [x + side * 0.17, 3.32, z],
          [side * 4.55, 4.47, z],
          [side * 2.98, 5.32, z],
        ],
        0.038,
        teal,
      );
    }
    for (let i = 0; i < 6; i++) {
      box(
        side * (2.94 + i * 0.32),
        0.026,
        coreZ + 2.67,
        0.17,
        0.03,
        0.55,
        ivory,
      );
      box(side * 6.1, 0.49 + i * 0.43, -43.13, 1.55, 0.035, 0.05, shell);
    }
  }
  cabinet(
    'core',
    'IMPLANT DIRECTIVE   /   0017',
    0,
    -33.1,
    'Access central resurrection control',
  );
  // Paired diagnostic stations display the same waveform in different rooms.
  const readheads = [
    {
      id: 'zeroTrace',
      x: 13.8,
      z: -40.6,
      header: '00   /   ORIGINAL TRACE',
      label: 'Sample the original carrier',
    },
    {
      id: 'hostTrace',
      x: -14.1,
      z: -17.3,
      header: '17   /   WRIST TRACE',
      label: 'Place your wrist on the optical reader',
    },
  ] as const;
  tank(13.8, -42.2, 0.74, true);
  for (const h of readheads) {
    cabinet(h.id, h.header, h.x, h.z, h.label);
    box(h.x + 0.58, 1.47, h.z + 0.1, 0.29, 0.12, 0.23, black);
    box(h.x + 0.58, 1.54, h.z + 0.1, 0.19, 0.018, 0.12, pulse);
    plate(
      h.id === 'zeroTrace' ? 'REFERENCE   /   00' : 'LIVE   /   17',
      h.x,
      2.4,
      h.z - 0.23,
      1.69,
      0.24,
    );
    wire(
      [
        [h.x - 0.64, 1.39, h.z - 0.31],
        [h.x - 0.83, 0.65, h.z - 0.48],
        [h.x - 0.94, 0.14, h.z - 1.04],
        [h.x - 0.91, 0.12, h.z - 2.18],
      ],
      0.047,
      black,
    );
  }
  const shutters: {
    m: T.Mesh;
    block: ReturnType<typeof bounds>;
    time: number;
  }[] = [];
  for (const [x, z, time] of [
    [-12.4, -26, 23],
    [12.4, -12, 48],
  ]) {
    const m = mesh(new T.BoxGeometry(2.96, 2.85, 0.2), iron, x, 4.72, z);
    const block = bounds(x, offset + z, 3.02, 0.22);
    block.active = false;
    b.walls.push(block);
    shutters.push({ m, block, time });
  }
  for (const s of [-1, 1]) {
    cabinet(
      'transferRelay',
      '01   /   INNER SEAL',
      s * 13.85,
      -29.3,
      'Release the inner evacuation relay',
    );
    cabinet(
      'surfaceRelay',
      '02   /   OUTER SEAL',
      s * 13.7,
      -9.0,
      'Acknowledge the outer evacuation relay',
    );
    for (const z of [-31, -15.5]) {
      const x = s * 8;
      box(x, 1.08, z, 1.27, 2.16, 0.83, iron, true);
      const hatch = mesh(
        new T.BoxGeometry(1.1, 1.96, 0.045),
        black,
        x,
        1.08,
        z + 0.438,
      );
      for (let i = 0; i < 3; i++)
        box(x, 1.87 - i * 0.105, z + 0.47, 0.72, 0.031, 0.018, pale);
      target('hide', hatch, 'Hide in isolation cabinet');
    }
  }
  // A small phosphor display updates only four times per second.
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!,
    texture = canvasTexture(canvas);
  const display = mesh(
    new T.PlaneGeometry(3.06, 1.34),
    new T.MeshBasicMaterial({ map: texture }),
    -10.4,
    2.68,
    -7.71,
  );
  let lastFrame = -1;
  function feed(time: number, deaths: number, delta: number) {
    const frame = Math.floor(time * 4);
    if (frame === lastFrame) return;
    lastFrame = frame;
    ctx.fillStyle = '#122325';
    ctx.fillRect(0, 0, 256, 112);
    ctx.fillStyle = '#94c7b6';
    ctx.font = '11px monospace';
    ctx.fillText('ARCHIVE  /  SUBJECT 0017', 8, 15);
    ctx.fillText(diagnoses[Math.min(4, deaths)], 8, 103);
    // Ghosted exposures occupy adjacent recovery beds on the tape.
    ctx.fillStyle = '#344540';
    ctx.fillRect(6, 76, 244, 2);
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(18 + i * 41, 69, 28, 3);
      ctx.fillRect(18 + i * 41, 72, 2, 5);
    }
    const count = Math.min(5, deaths + 1);
    for (let i = 0; i < count; i++) {
      const x = 31 + i * 39 + Math.sin(frame * 0.24 + i) * 2;
      ctx.fillStyle = i === count - 1 ? '#c7dacc' : '#53837a';
      ctx.beginPath();
      ctx.ellipse(x, 42, 4, 6, 0, 0, 7);
      ctx.fill();
      ctx.fillRect(x - 5, 49, 10, 18);
      ctx.fillRect(x - 7, 57, 3, 15);
      ctx.fillRect(x + 5, 57, 3, 15);
      ctx.fillRect(x - 4, 65, 3, 13);
      ctx.fillRect(x + 2, 65, 3, 13);
    }
    ctx.fillStyle = '#9ba';
    ctx.fillRect(0, 80, 256 * delta, 1);
    texture.needsUpdate = true;
  }
  const reflection = new T.Group();
  scene.add(reflection);
  const silhouette = glow(0x7d9685),
    shape = new T.IcosahedronGeometry(1, 0);
  for (const [x, y, w, h] of [
    [0.04, 1.82, 0.12, 0.18],
    [0, 1.41, 0.21, 0.32],
    [-0.22, 1.12, 0.055, 0.42],
    [0.21, 1.04, 0.054, 0.5],
    [-0.12, 0.56, 0.08, 0.43],
    [0.11, 0.54, 0.07, 0.45],
  ]) {
    const m = new T.Mesh(shape, silhouette);
    m.scale.set(w, h, 0.075);
    m.position.set(x, y, 0);
    reflection.add(m);
  }
  reflection.position.set(13.87, 0, offset - 23.73);
  const shard = mesh(new T.BoxGeometry(0.7, 0.06, 0.51), shell, 4.35, 4.8, -28);
  const arc = mesh(new T.IcosahedronGeometry(0.11, 0), ivory, 4.31, 3.34, -28);
  arc.visible = false;
  function reset() {
    hatchLeaves.forEach((m, i) => (m.position.x = 6.72 + i * 1.56));
    card.visible = true;
    for (const s of shutters) {
      s.m.position.y = 4.72;
      s.block.active = false;
    }
    shard.position.y = 4.8;
    arc.visible = false;
    reflection.visible = false;
  }
  return {
    card,
    hatchLeaves,
    shutters,
    pulse,
    feed,
    display,
    reflection,
    shard,
    arc,
    reset,
  };
}

export function exterior(scene: T.Scene) {
  const yard = new T.Group();
  scene.add(yard);
  yard.position.z = -290;
  yard.visible = false;
  const material = (color: number) => new T.MeshBasicMaterial({ color });
  function part(
    geo: T.BufferGeometry,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
  ) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    yard.add(m);
    return m;
  }
  const charcoal = material(0x273531),
    moss = material(0x44534b),
    light = material(0xded5aa);
  part(new T.BoxGeometry(90, 0.3, 80), moss, 0, -0.16, -12);
  const dome = new T.SphereGeometry(51, 24, 12);
  const colors = [],
    horizon = new T.Color(0xb8b9a2),
    zenith = new T.Color(0x647d80),
    sample = new T.Color();
  for (let i = 0; i < dome.attributes.position.count; i++) {
    sample
      .copy(horizon)
      .lerp(zenith, Math.max(0, dome.attributes.position.getY(i) / 51));
    colors.push(sample.r, sample.g, sample.b);
  }
  dome.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const sky = part(
    dome,
    new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.BackSide,
      fog: false,
      depthWrite: false,
    }),
    0,
    0,
    0,
  );
  sky.renderOrder = -2;
  part(new T.CircleGeometry(1.28, 18), light, -8.5, 8.9, -33);
  const rng = seeded(8041);
  // Three staggered whorls per spruce and a bare trunk, instanced across the verge.
  const count = 65,
    canopies = new T.InstancedMesh(
      new T.ConeGeometry(1, 1, 7, 1),
      charcoal,
      count * 3,
    );
  const trunks = new T.InstancedMesh(
    new T.CylinderGeometry(0.13, 0.18, 1, 5),
    material(0x4a493c),
    count,
  );
  const pose = new T.Object3D();
  for (let i = 0; i < count; i++) {
    const h = 2.5 + rng() * 6.8,
      x = (rng() - 0.5) * 70,
      z = -14 - rng() * 23,
      lean = (rng() - 0.5) * 0.095;
    pose.rotation.set(0, rng() * 6.28, lean);
    pose.position.set(x, h * 0.36, z);
    pose.scale.set(0.72, h * 0.72, 0.72);
    pose.updateMatrix();
    trunks.setMatrixAt(i, pose.matrix);
    for (let j = 0; j < 3; j++) {
      const radius = h * (0.19 - 0.045 * j);
      pose.scale.set(radius, h * (0.46 - j * 0.054), radius * 0.86);
      pose.position.set(x + lean * j * 0.22, h * (0.39 + 0.19 * j), z);
      pose.updateMatrix();
      canopies.setMatrixAt(i * 3 + j, pose.matrix);
    }
  }
  yard.add(canopies, trunks);
  for (let layer = 0; layer < 2; layer++) {
    const ridge = new T.Shape();
    ridge.moveTo(-44, -2);
    for (let i = 0; i <= 35; i++)
      ridge.lineTo(
        -44 + i * 2.52,
        3.65 + layer * 2.3 + Math.sin(i * 0.46 + layer) * 1.92 + rng() * 0.9,
      );
    ridge.lineTo(45, -2);
    ridge.closePath();
    part(
      new T.ShapeGeometry(ridge),
      material(layer ? 0x75847a : 0x5c7169),
      0,
      0,
      -37 - layer * 2,
    );
  }
  part(new T.BoxGeometry(3.4, 0.055, 26), material(0x68726a), 0.1, 0.02, -8);
  for (let i = 0; i < 12; i++) {
    if (i !== 5) part(
      new T.BoxGeometry(0.075, 1.13, 0.075),
      charcoal,
      -3,
      0.53,
      3 - i * 1.7,
    );
    part(new T.BoxGeometry(3.38, 0.01, 0.025), moss, 0.1, 0.052, 3 - i * 1.8);
  }
  part(new T.BoxGeometry(0.055, 0.06, 8.8), charcoal, -3, 0.91, -11.6);
  part(new T.BoxGeometry(0.055, 0.06, 7.8), charcoal, -3, 0.91, 0.1);
  part(new T.BoxGeometry(2.4, 0.07, 3.35), material(0x68726a), -2.27, 0.036, -5.51);
  const service = firstBus();
  yard.add(service.bus);
  part(new T.BoxGeometry(4.6, 0.055, 36), material(0x4c5753), -4.7, 0.02, -13);
  const routeSign = sign(
    'FIRST BUS   /   06:10',
    1.65,
    0.32,
    '#32443f',
    '#dde2c6',
  );
  routeSign.position.set(2.6, 2.48, -4.12);
  yard.add(routeSign);
  for (const x of [1.1, 4.1])
    part(new T.BoxGeometry(0.087, 2.72, 0.1), charcoal, x, 1.35, -4.18);
  part(new T.BoxGeometry(3.49, 0.11, 1.16), charcoal, 2.6, 2.77, -4.11);
  part(new T.BoxGeometry(1.11, 0.095, 0.43), moss, 3.79, 0.56, -3.75);
  part(new T.BoxGeometry(0.36, 0.54, 0.26), charcoal, 3.79, 0.26, -3.75);
  const slab = material(0x485853);
  part(new T.BoxGeometry(2.7, 1.97, 0.16), slab, 2.6, 1.03, -4.1);
  part(
    new T.BoxGeometry(2.5, 1.73, 0.04),
    material(0x70837c),
    2.6,
    1.04,
    -3.995,
  );
  for (let i = 0; i < 8; i++) {
    const h = 0.2 + rng() * 0.32;
    part(
      new T.ConeGeometry(0.18, h, 5),
      material(0x5d736a),
      1.55 + i * 0.29,
      0.76 + h * 0.5,
      -3.96,
    );
  }
  const shade = material(0x293c34),
    skin = new T.MeshLambertMaterial({
      color: 0x839583,
      emissive: 0x34362d,
      flatShading: true,
    }),
    limb = new T.IcosahedronGeometry(1, 0);
  const echo = new T.Group();
  echo.position.set(2.6, 0.08, -3.94);
  yard.add(echo);
  for (const [x, y, w, h] of [
    [0.06, 1.65, 0.13, 0.19],
    [0, 1.24, 0.21, 0.3],
    [-0.23, 0.94, 0.05, 0.39],
    [0.23, 0.89, 0.054, 0.43],
    [-0.12, 0.43, 0.08, 0.41],
    [0.11, 0.44, 0.07, 0.42],
  ]) {
    const m = new T.Mesh(limb, shade);
    m.scale.set(w, h, 0.044);
    m.position.set(x, y, 0);
    echo.add(m);
  }
  const hands = new T.Group();
  for (const side of [-1, 1]) {
    const hand = new T.Group();
    hands.add(hand);
    hand.position.set(side * 0.235, -0.15, -0.62);
    hand.rotation.z = -side * 0.45;
    const band = new T.Mesh(
      new T.CylinderGeometry(0.04, 0.043, 0.033, 8),
      charcoal,
    );
    band.scale.z = 0.63;
    band.position.y = -0.106;
    hand.add(band);
    const path = new T.CatmullRomCurve3([
      new T.Vector3(-0.017, -0.082, 0.02),
      new T.Vector3(0.003, -0.037, 0.022),
      new T.Vector3(-0.012, 0.009, 0.024),
      new T.Vector3(0.009, 0.063, 0.02),
    ]);
    hand.add(new T.Mesh(new T.TubeGeometry(path, 7, 0.0036, 4, false), shade));
    for (const [x, y, w, h] of [
      [0, -0.12, 0.044, 0.14],
      [0, 0.013, 0.06, 0.068],
      [-0.039, 0.085, 0.012, 0.053],
      [-0.014, 0.104, 0.011, 0.073],
      [0.012, 0.1, 0.011, 0.067],
      [0.037, 0.079, 0.011, 0.054],
      [0.064, 0.025, 0.016, 0.045],
    ]) {
      const m = new T.Mesh(limb, skin);
      m.scale.set(w, h, 0.023);
      m.position.set(x * side, y, 0);
      hand.add(m);
    }
  }
  hands.visible = false;
  return { yard, echo, hands, skin, service };
}
