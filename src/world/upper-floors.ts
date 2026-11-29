import * as T from 'three';
import { levels } from '../game/levels';
import { bounds, type Bounds } from '../player/collision';
import type { Target } from './facility';
import { sign } from './surfaces';

export interface Builders {
  scene: T.Scene;
  walls: Bounds[];
  targets: Target[];
  box: (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    material: T.Material,
    block?: boolean,
  ) => void;
  part: (
    geometry: T.BufferGeometry,
    material: T.Material,
    x: number,
    y: number,
    z: number,
    rotation?: T.Euler,
  ) => void;
  floor: T.Material;
  tile: T.Material;
  iron: T.Material;
  pale: T.Material;
  black: T.Material;
}

export function buildUpperFloor(level: 1 | 2, b: Builders) {
  const z = levels[level].offset,
    decon = level === 1;
  const amber = new T.MeshBasicMaterial({ color: 0xd0a35e });
  const guide = new T.MeshBasicMaterial({ color: decon ? 0x8fc9bc : 0xa5bf88 });
  const box = (
    x: number,
    y: number,
    localZ: number,
    w: number,
    h: number,
    d: number,
    mat: T.Material,
    solid = false,
  ) => b.box(x, y, z + localZ, w, h, d, mat, solid);
  function label(
    text: string,
    x: number,
    y: number,
    localZ: number,
    w: number,
    h: number,
    angle = 0,
  ) {
    const mesh = sign(text, w, h, '#25322d', '#d2d7bc');
    mesh.position.set(x, y, z + localZ);
    mesh.rotation.y = angle;
    b.scene.add(mesh);
  }
  box(0, -0.09, -7, 10.4, 0.18, 22.4, b.floor);
  box(0, 3.7, -7, 10.4, 0.2, 22.4, b.iron);
  for (const x of [-5.15, 5.15])
    box(x, 1.8, -7, 0.3, 3.6, 22.4, decon ? b.tile : b.iron, true);
  for (const end of [4.12, -18.15])
    box(0, 1.8, end, 10.4, 3.6, 0.24, b.iron, true);

  // The upper landings have their own treatment stretcher and safe spawn.
  const bedX = levels[level].spawnX + 1.05;
  box(bedX, 0.84, 2.15, 0.9, 0.19, 1.86, b.pale, true);
  for (const dx of [-0.31, 0.31])
    for (const dz of [-0.74, 0.74])
      box(bedX + dx, 0.4, 2.15 + dz, 0.06, 0.8, 0.06, b.iron);
  label(levels[level].name.toUpperCase(), 0, 2.55, 3.97, 3.6, 0.42, Math.PI);
  const doorX = decon ? -2.5 : 2.5,
    gateZ = -15.6;
  const leftEdge = doorX - 1.05,
    rightEdge = doorX + 1.05;
  box((-5 + leftEdge) / 2, 1.8, gateZ, leftEdge + 5, 3.6, 0.24, b.pale, true);
  box((5 + rightEdge) / 2, 1.8, gateZ, 5 - rightEdge, 3.6, 0.24, b.pale, true);
  box(doorX, 3.15, gateZ, 2.1, 1, 0.24, b.iron);
  label(
    decon ? 'AIRLOCK  /  SURFACE ACCESS' : 'SURFACE LIFT',
    doorX,
    2.98,
    gateZ + 0.14,
    2.05,
    0.24,
  );
  const door = new T.Mesh(new T.BoxGeometry(2.1, 2.65, 0.23), b.iron);
  door.position.set(doorX, 1.325, z + gateZ);
  b.scene.add(door);
  const block = bounds(doorX, z + gateZ, 2.1, 0.23);
  b.walls.push(block);
  for (const side of [-1, 1])
    box(doorX + side * 1.11, 1.35, gateZ + 0.14, 0.05, 2.65, 0.035, guide);
  for (const localZ of [1, -4, -9, -14]) {
    box(0, 3.49, localZ, 1.55, 0.08, 0.18, guide);
    box(decon ? -4.9 : 4.9, 0.23, localZ, 0.05, 0.09, 0.68, guide);
  }

  if (decon) {
    // Offset pressure vessels split the airlock approach into two walkable aisles.
    for (const [x, d] of [
      [-1.75, -3.6],
      [1.4, -8.5],
      [-2.1, -11.4],
    ]) {
      b.part(
        new T.CylinderGeometry(0.79, 0.79, 2.26, 12),
        b.pale,
        x,
        1.2,
        z + d,
      );
      for (const y of [0.26, 1.96, 2.37])
        b.part(
          new T.CylinderGeometry(0.825, 0.825, 0.1, 12),
          b.iron,
          x,
          y,
          z + d,
        );
      b.walls.push(bounds(x, z + d, 1.62, 1.62, 2.36));
      box(x, 1.56, d + 0.79, 0.45, 0.06, 0.035, amber);
    }
  } else {
    // Staggered baggage cages create blind turns on the way to the dispatch reader.
    for (const [x, d] of [
      [-1.7, -3.4],
      [2.1, -7.5],
      [-1.35, -11.6],
    ]) {
      box(x, 0.13, d, 2.75, 0.22, 1.13, b.iron, true);
      box(x, 1.1, d, 2.56, 1.7, 0.9, b.black);
      for (const dx of [-1.28, -0.64, 0, 0.64, 1.28])
        box(x + dx, 1.22, d + 0.5, 0.055, 2.15, 0.055, b.pale);
      box(x, 2.28, d, 2.75, 0.07, 1.13, b.iron);
      b.walls[b.walls.length - 1].height = 2.31;
    }
  }
  const x = decon ? 4.87 : -4.87,
    side = decon ? -1 : 1,
    d = decon ? -7.2 : -10;
  box(x, 1.45, d, 0.22, 0.82, 0.81, b.black);
  const control = new T.Mesh(
    decon
      ? new T.TorusGeometry(0.22, 0.045, 5, 12)
      : new T.BoxGeometry(0.1, 0.27, 0.2),
    amber,
  );
  control.position.set(x + side * 0.17, 1.45, z + d);
  if (decon) {
    control.rotation.y = Math.PI / 2;
    box(x + side * 0.165, 1.45, d, 0.035, 0.38, 0.032, amber);
  }
  b.scene.add(control);
  b.targets.push({
    id: decon ? 'purge' : 'dispatch',
    mesh: control,
    position: control.position.clone(),
    label: decon
      ? 'Vent decontamination line'
      : 'Scan card to call surface lift',
  });
  label(
    decon ? 'PURGE VALVE' : 'LIFT DISPATCH',
    x + side * 0.13,
    2.1,
    d,
    1.24,
    0.19,
    (side * Math.PI) / 2,
  );
  return { key: levels[level].gate, mesh: door, block, base: door.position.y };
}
