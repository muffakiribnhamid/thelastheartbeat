import * as T from 'three';
import type { Builders } from './upper-floors';
import type { TargetId } from './facility';
import { bounds } from '../player/collision';
import {
  branchNames,
  fuseNames,
  generatorSeconds,
  type Maintenance,
} from '../game/maintenance';
import {
  bay,
  plan,
  station,
  landmark,
  shelters,
  diesel,
  lift,
} from './maintenance-plan';
import { sign, seeded } from './surfaces';

export function buildMaintenance(b: Builders) {
  const { iron, pale, black, tile, floor, scene } = b;
  const paint = new T.MeshStandardMaterial({
    color: 0xb78c35,
    roughness: 0.82,
  });
  const oxide = new T.MeshStandardMaterial({
    color: 0x79422c,
    roughness: 0.91,
  });
  const glow = (color: number) => new T.MeshBasicMaterial({ color });
  const amber = glow(0xf8b55f),
    mint = glow(0xa0e4b0),
    scarlet = glow(0xc64a36);
  const brush = glow(0x7b7962);
  const box = b.box;
  function mesh(
    geo: T.BufferGeometry,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
  ) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    scene.add(m);
    return m;
  }
  function plate(
    text: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    angle = 0,
    ink = '#eee2b9',
  ) {
    const m = sign(text, w, h, '#262925', ink);
    m.position.set(x, y, z);
    m.rotation.y = angle;
    scene.add(m);
    return m;
  }
  function target(
    id: TargetId,
    m: T.Mesh,
    label: string,
    slot?: number,
    entry?: string,
    echo?: string,
  ) {
    b.targets.push({
      id,
      mesh: m,
      label,
      slot,
      entry,
      echo,
      position: m.position.clone(),
    });
  }
  function pipe(
    x: number,
    y: number,
    z: number,
    length: number,
    r: number,
    axis: 'x' | 'y' | 'z',
    mat: T.Material = oxide,
  ) {
    b.part(
      new T.CylinderGeometry(r, r, length, 8),
      mat,
      x,
      y,
      z,
      new T.Euler(
        axis === 'z' ? Math.PI / 2 : 0,
        0,
        axis === 'x' ? Math.PI / 2 : 0,
      ),
    );
  }
  const mid = station(7, 9.5);
  box(0, -0.1, mid.z, 15 * bay, 0.2, 20 * bay, floor);
  box(0, 3.28, mid.z, 15 * bay, 0.2, 20 * bay, iron);
  const open = (c: number, r: number) =>
    Boolean(plan[r]?.[c] && plan[r][c] !== '#');
  // Merge contiguous boundary faces. Their collision volumes match the visible concrete.
  for (let row = 0; row < plan.length; row++)
    for (const side of [-1, 1]) {
      let col = 0;
      while (col < 15) {
        if (!open(col, row) || open(col, row + side)) {
          col++;
          continue;
        }
        const start = col++;
        while (col < 15 && open(col, row) && !open(col, row + side)) col++;
        const p = station((start + col - 1) / 2, row + side * 0.5);
        box(
          p.x,
          1.59,
          p.z,
          (col - start) * bay + 0.14,
          3.18,
          0.17,
          row < 6 ? tile : iron,
          true,
        );
        box(
          p.x,
          0.29,
          p.z,
          (col - start) * bay,
          0.095,
          0.185,
          row < 6 ? paint : oxide,
        );
      }
    }
  for (let col = 0; col < 15; col++)
    for (const side of [-1, 1]) {
      let row = 0;
      while (row < plan.length) {
        if (!open(col, row) || open(col + side, row)) {
          row++;
          continue;
        }
        const start = row++;
        while (row < plan.length && open(col, row) && !open(col + side, row))
          row++;
        const p = station(col + side * 0.5, (start + row - 1) / 2);
        box(p.x, 1.59, p.z, 0.17, 3.18, (row - start) * bay + 0.14, iron, true);
        box(p.x, 0.29, p.z, 0.185, 0.095, (row - start) * bay, oxide);
      }
    }
  // Egress cable and periodic low reflectors are independent of either power bus.
  for (let row = 0; row < 19; row++) {
    const p = station(7, row);
    box(-0.87, 0.015, p.z, 0.055, 0.02, bay, row < 5 ? amber : brush);
    for (const x of [-0.65, 0.62])
      pipe(x, 2.94, p.z, bay, 0.09, 'z', x < 0 ? oxide : pale);
    if (row % 2 === 0) {
      box(0, 2.76, p.z, 2.42, 0.15, 0.16, iron);
      box(0.87, 0.035, p.z, 0.24, 0.026, 0.075, mint);
      box(0.78, 2.67, p.z, 0.19, 0.04, 0.11, scarlet);
    }
  }
  for (const row of [3, 6, 11, 14, 17]) {
    const p = station(7, row);
    box(0, 0.017, p.z, row === 17 ? 8 * bay : 12 * bay, 0.022, 0.045, brush);
    pipe(0, 2.87, p.z, row === 17 ? 8 * bay : 12 * bay, 0.13, 'x');
  }
  const turn = station(7, 3),
    controlBay = landmark('P');
  box(
    (controlBay.x - 0.87) / 2,
    0.039,
    turn.z,
    controlBay.x + 0.87,
    0.017,
    0.06,
    amber,
  );
  box(
    controlBay.x,
    0.039,
    (turn.z + controlBay.z) / 2,
    0.06,
    0.017,
    bay,
    amber,
  );
  function gantry(text: string, col: number, row: number, color = amber) {
    const p = station(col, row);
    box(p.x, 2.71, p.z, 2.49, 0.35, 0.17, black);
    plate(text, p.x, 2.72, p.z + 0.095, 2.42, 0.28);
    box(p.x - 0.98, 2.49, p.z, 0.31, 0.047, 0.19, color);
  }
  gantry('B4   /   MAINTENANCE', 7, 2);
  gantry('← STORES     CONTROL →', 7, 3);
  gantry('← SUMP     CELLS →', 7, 6);
  gantry('↓ MACHINE HALL', 7, 12);
  gantry('E4   /   TRANSFER LIFT', 7, 18, mint);
  for (const [c, r, name] of [
    [2, 3, '01   STORES'],
    [2, 8, '02   SUMP'],
    [11, 8, '03   CONTAINMENT'],
    [11, 3, 'ELECTRICAL CONTROL'],
    [3, 14, 'DIESEL   /   D-09'],
  ] as const) {
    const p = station(c, r);
    plate(name, p.x, 2.53, p.z - 1.04, 2.32, 0.36);
  }

  // Shelves filled with tagged ceramic sleeves, relay cases and linen restraints.
  for (const [col, row] of [
    [1, 2],
    [4, 2],
    [1, 13],
    [12, 15],
  ]) {
    const p = station(col, row);
    for (const dx of [-0.83, 0.83])
      box(p.x + dx, 1.02, p.z - 0.6, 0.075, 2, 0.64, pale);
    for (const height of [0.27, 1, 1.82]) {
      box(p.x, height, p.z - 0.6, 1.85, 0.08, 0.75, iron);
      for (const dx of [-0.51, 0.38])
        box(p.x + dx, height + 0.19, p.z - 0.61, 0.58, 0.31, 0.46, oxide);
    }
    b.walls.push(bounds(p.x, p.z - 0.6, 1.85, 0.75, 2.04));
  }
  const wet = new T.MeshStandardMaterial({
    color: 0x344a47,
    roughness: 0.18,
    metalness: 0.52,
  });
  const sump = landmark('U');
  for (const [dx, dz, w, h] of [
    [0, 0, 4.3, 1.7],
    [-1.5, -2.2, 1.7, 4.5],
    [1.45, 1.5, 1.35, 1.7],
  ]) {
    box(sump.x + dx, 0.012, sump.z + dz, w, 0.018, h, wet);
  }
  for (const dx of [-0.55, 0.06, 0.66]) {
    pipe(sump.x + dx, 2.42, sump.z, 4.9, 0.18, 'z');
    pipe(sump.x + dx, 2.05, sump.z + 0.78, 0.74, 0.15, 'y');
    pipe(sump.x + dx, 1.7, sump.z + 0.78, 0.08, 0.21, 'y', pale);
  }
  // A slotted trench breaks the wet floor into a drainage channel.
  box(sump.x + 1.48, 0.026, sump.z - 0.7, 0.61, 0.025, 3.7, black);
  for (let i = 0; i < 16; i++)
    box(
      sump.x + 1.48,
      0.052,
      sump.z - 2.42 + i * 0.22,
      0.56,
      0.035,
      0.06,
      pale,
    );
  const cell = landmark('C');
  for (const dx of [-1.7, 1.75]) {
    box(cell.x + dx, 0.36, cell.z - 2.25, 1.02, 0.72, 2.15, iron, true);
    box(cell.x + dx, 0.77, cell.z - 2.25, 0.94, 0.15, 1.94, pale);
    for (const dz of [-0.55, 0.57])
      box(cell.x + dx, 0.87, cell.z - 2.25 + dz, 1, 0.045, 0.13, black);
  }
  const record = plate(
    'TRANSFER LEDGER   /   0017',
    cell.x,
    1.57,
    cell.z - 1.03,
    1.5,
    0.35,
  );
  target(
    'record',
    record,
    'Read restraint transfer ledger',
    undefined,
    'Six returned from theatre. We put their names on the machines so nobody would ask where they slept.',
    'Your signature releases Subject Zero. The ink is still wet.',
  );
  const duct = station(13, 10);
  for (let i = -2; i <= 3; i++) {
    box(duct.x, 2.32, duct.z + i * 1.14, 2.47, 0.25, 0.11, pale);
    box(duct.x + 0.95, 0.12, duct.z + i * 1.14, 0.13, 0.1, 0.11, mint);
  }
  // The return duct links both cross passages. The three lockers are never compulsory.
  for (const [i, p] of shelters.entries()) {
    box(p.x - 0.48, 1.08, p.z - 0.63, 1.13, 2.16, 0.8, iron, true);
    const face = mesh(
      new T.BoxGeometry(0.98, 1.97, 0.055),
      black,
      p.x - 0.48,
      1.06,
      p.z - 0.2,
    );
    for (let j = 0; j < 4; j++)
      box(p.x - 0.48, 1.8 - j * 0.1, p.z - 0.163, 0.57, 0.029, 0.032, pale);
    box(p.x - 0.12, 1.06, p.z - 0.15, 0.045, 0.18, 0.038, amber);
    target('hide', face, 'Hide in service locker ' + (i + 1));
  }
  const fuses = ['F', 'U', 'C'].map((key, i) => {
    const p = landmark(key);
    box(p.x, 0.49, p.z + 0.12, 0.89, 0.98, 0.67, iron, true);
    box(p.x, 1.01, p.z + 0.12, 1.0, 0.075, 0.79, paint);
    const f = mesh(
      new T.CylinderGeometry(0.083, 0.083, 0.36, 8),
      mint,
      p.x,
      1.16,
      p.z + 0.12,
    );
    f.rotation.z = Math.PI / 2;
    target('fuse', f, 'Take ' + fuseNames[i] + ' fuse', i);
    return f;
  });
  const panel = landmark('P'),
    pz = panel.z - 0.82;
  box(panel.x, 1.27, pz - 0.18, 3.36, 2.52, 0.36, iron, true);
  // Three exposed cold-start leads disappear back into the ceiling tray.
  for (let i = 0; i < 3; i++) {
    const xs = panel.x - 1.37 + i * 0.17;
    const cable = new T.CatmullRomCurve3([
      new T.Vector3(0, 0, 0),
      new T.Vector3(-0.12, 0.22, 0.09),
      new T.Vector3(-0.35, 0.38, 0.04),
      new T.Vector3(-0.48, 0.72, -0.06),
    ]);
    b.part(
      new T.TubeGeometry(cable, 7, 0.036, 5, false),
      i === 1 ? oxide : black,
      xs,
      2.48,
      pz - 0.1,
    );
    pipe(xs, 2.51, pz - 0.1, 0.11, 0.06, 'y', pale);
  }
  plate('D-09   /   AUTOMATIC TRANSFER', panel.x, 2.33, pz + 0.018, 3.12, 0.27);
  plate(
    'OIL + COOLANT  →  B      /      IGNITION  →  A',
    panel.x,
    2.02,
    pz + 0.025,
    3.12,
    0.23,
  );
  const sockets: T.Mesh<T.BoxGeometry, T.MeshBasicMaterial>[] = [];
  const selectors: T.Mesh[] = [];
  const fitted: T.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const x = panel.x + (i - 1) * 1.02;
    box(x, 1.85, pz + 0.035, 0.74, 0.13, 0.07, black);
    const ceramic = mesh(
      new T.CylinderGeometry(0.045, 0.045, 0.44, 8),
      pale,
      x,
      1.85,
      pz + 0.11,
    );
    ceramic.rotation.z = Math.PI / 2;
    fitted.push(ceramic);
    for (const side of [-1, 1])
      box(x + side * 0.25, 1.85, pz + 0.08, 0.07, 0.12, 0.1, paint);
    plate('A         B', x, 1.38, pz + 0.088, 0.63, 0.12);
    box(x, 1.48, pz + 0.035, 0.7, 0.52, 0.07, black);
    const bulb = new T.Mesh(
      new T.BoxGeometry(0.25, 0.09, 0.08),
      glow(0x79432e),
    );
    bulb.position.set(x, 1.74, pz + 0.1);
    scene.add(bulb);
    sockets.push(bulb);
    const lever = mesh(
      new T.BoxGeometry(0.18, 0.28, 0.15),
      paint,
      x,
      1.43,
      pz + 0.15,
    );
    selectors.push(lever);
    target('selector', lever, 'Throw ' + branchNames[i] + ' selector', i);
    plate(branchNames[i].toUpperCase(), x, 1.12, pz + 0.055, 0.86, 0.16);
  }
  const service = plate(
    'FIT FUSES',
    panel.x - 0.86,
    0.73,
    pz + 0.1,
    1.02,
    0.29,
  );
  target('inspect', service, 'Inspect / fit ceramic fuses');
  const test = plate(
    'TEST BUS',
    panel.x + 0.86,
    0.73,
    pz + 0.1,
    1.02,
    0.29,
    0,
    '#f1b85e',
  );
  target('testBus', test, 'Test transfer bus continuity');

  // Twin inline diesel heads and their exhaust headers.
  const g = diesel;
  // Raised skid, cooling ribs and marked inspection perimeter.
  for (const side of [-1, 1]) {
    box(g.x, 0.037, g.z - 0.35 + side * 1.2, 4.44, 0.045, 0.09, paint);
    box(g.x + side * 2.18, 0.037, g.z - 0.35, 0.08, 0.045, 2.44, paint);
    for (const dx of [-1.3, -0.42, 0.42, 1.3])
      box(g.x + dx, 0.12, g.z - 0.35 + side * 0.8, 0.26, 0.2, 0.28, pale);
  }
  for (let i = 0; i < 9; i++)
    box(g.x - 1.15 + i * 0.28, 0.42, g.z + 0.5, 0.08, 0.48, 0.055, iron);
  box(g.x, 0.39, g.z - 0.35, 3.56, 0.76, 1.68, black, true);
  box(g.x, 1.05, g.z - 0.42, 3.2, 0.92, 1.4, oxide, true);
  for (let i = -2; i <= 2; i++) {
    const x = g.x + i * 0.56;
    pipe(x, 1.61, g.z - 0.63, 0.53, 0.25, 'y', iron);
    pipe(x, 1.52, g.z + 0.24, 0.65, 0.14, 'z', pale);
    box(x, 1.7, g.z - 0.27, 0.42, 0.12, 0.6, black);
  }
  pipe(g.x, 1.95, g.z - 0.64, 3.34, 0.16, 'x');
  pipe(g.x - 1.48, 2.44, g.z - 0.64, 1.06, 0.17, 'y');
  const crank = mesh(
    new T.TorusGeometry(0.24, 0.045, 6, 12),
    amber,
    g.x,
    1.12,
    g.z + 0.48,
  );
  for (let i = 0; i < 3; i++) {
    const spoke = new T.Mesh(new T.BoxGeometry(0.039, 0.45, 0.04), amber);
    spoke.rotation.z = (i * Math.PI) / 3;
    crank.add(spoke);
  }
  target('crank', crank, 'Crank diesel starter');
  const gauge = mesh(
    new T.CylinderGeometry(0.22, 0.22, 0.055, 12),
    pale,
    g.x + 1.03,
    1.14,
    g.z + 0.45,
  );
  gauge.rotation.x = Math.PI / 2;
  const dial = mesh(
    new T.BoxGeometry(0.025, 0.17, 0.028),
    black,
    g.x + 1.03,
    1.14,
    g.z + 0.51,
  );
  plate('RPM', g.x + 1.03, 0.83, g.z + 0.5, 0.49, 0.12);
  plate('MANUAL START', g.x, 0.64, g.z + 0.52, 1.35, 0.18);

  const gateZ = lift.z + bay * 0.5;
  const door = mesh(
    new T.BoxGeometry(bay - 0.08, 2.7, 0.19),
    pale,
    lift.x,
    1.35,
    gateZ,
  );
  const block = bounds(0, gateZ, bay, 0.22);
  b.walls.push(block);
  for (const side of [-1, 1])
    box(side * 1.21, 1.35, gateZ + 0.13, 0.075, 2.7, 0.09, mint);
  // Solid wings prevent reaching the car around its shutter.
  box(0, 2.9, gateZ, bay, 0.43, 0.19, black);
  plate('E4   /   MAINTENANCE', 0, 2.91, gateZ + 0.11, 2.33, 0.22);
  for (const dx of [-1.4, 1.4]) box(dx, 1.23, lift.z, 0.65, 0.06, 0.65, pale);
  const p = landmark('S');
  box(p.x + 1.82, 0.72, p.z, 1.05, 0.22, 1.93, pale, true);
  pipe(p.x + 1.82, 0.35, p.z, 0.7, 0.23, 'y', iron);

  const steamGeo = new T.BufferGeometry(),
    steamPoints = new Float32Array(48 * 3),
    rand = seeded(417);
  for (let i = 0; i < 48; i++) {
    steamPoints[i * 3] = (rand() - 0.5) * 1.05;
    steamPoints[i * 3 + 1] = rand() * 1.7;
    steamPoints[i * 3 + 2] = (rand() - 0.5) * 0.55;
  }
  steamGeo.setAttribute('position', new T.BufferAttribute(steamPoints, 3));
  const steam = new T.Points(
    steamGeo,
    new T.PointsMaterial({
      color: 0x9db7af,
      size: 0.09,
      transparent: true,
      opacity: 0.21,
      depthWrite: false,
    }),
  );
  steam.position.set(g.x - 1.47, 1.78, g.z - 0.64);
  scene.add(steam);
  const drops = mesh(
    new T.CylinderGeometry(0.024, 0.018, 0.22, 5),
    mint,
    sump.x,
    1.45,
    sump.z + 0.78,
  );
  const sparks = new T.Group();
  for (let j = 0; j < 7; j++) {
    const m = new T.Mesh(
      new T.BoxGeometry(0.018, 0.09 + j * 0.019, 0.019),
      amber,
    );
    m.position.set((rand() - 0.5) * 0.6, rand() * 0.45, (rand() - 0.5) * 0.24);
    m.rotation.z = rand() * 2 - 1;
    sparks.add(m);
  }
  sparks.position.set(panel.x + 1.52, 1.77, pz + 0.22);
  scene.add(sparks);
  const ghost = new T.Group(),
    shade = glow(0x101514);
  for (const [x, y, w, h] of [
    [0.07, 2.02, 0.14, 0.22],
    [0, 1.53, 0.24, 0.42],
    [-0.25, 1.09, 0.055, 0.52],
    [0.24, 1.23, 0.05, 0.49],
    [-0.13, 0.51, 0.072, 0.5],
    [0.14, 0.49, 0.065, 0.48],
  ]) {
    const bone = new T.Mesh(new T.IcosahedronGeometry(1, 0), shade);
    bone.position.set(x, y, 0);
    bone.scale.set(w, h, 0.12);
    ghost.add(bone);
  }
  scene.add(ghost);
  ghost.visible = false;
  const shutter = mesh(
    new T.BoxGeometry(0.98, 2.04, 0.1),
    iron,
    cell.x + 2.04,
    1.06,
    cell.z - 2.94,
  );
  const gate = { key: 'backupPower' as const, mesh: door, block, base: 1.35 };
  function spin(m: Maintenance) {
    if (!m.running) return;
    dial.rotation.z = 1.16 - (2.32 * m.elapsed) / generatorSeconds;
    crank.rotation.z = m.elapsed * 2;
  }
  function sync(m: Maintenance) {
    fuses.forEach((f, i) => (f.visible = !m.collected[i]));
    fitted.forEach((f) => (f.visible = m.installed));
    selectors.forEach((s, i) => {
      s.rotation.z = m.feederB[i] ? -0.52 : 0.52;
      sockets[i].material.color.setHex(
        m.fault > 0
          ? 0xff684f
          : m.routed
            ? 0xa5edbb
            : m.installed
              ? m.feederB[i]
                ? 0x90dcd6
                : 0xffbd6e
              : 0x724b42,
      );
    });
    crank.rotation.z = 0;
    dial.rotation.z = 1.16;
    spin(m);
  }
  return {
    gate,
    sync,
    spin,
    sparks,
    ghost,
    steam,
    drops,
    shutter,
    panel,
    sump,
  };
}
