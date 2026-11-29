import * as T from 'three';
import { seeded, surface } from '../world/surfaces';
import type { PatientZero } from './patient';

// A forward-bent ward patient with a surgical hood, an exposed neck brace and trailing restraints.
export function patientFigure(scene: T.Scene) {
  const body = new T.Group(),
    torso = new T.Group();
  const spine = new T.Group();
  spine.position.y = 0.98;
  torso.position.y = -0.98;
  spine.add(torso);
  body.add(spine);
  scene.add(body);
  body.visible = false;
  const material = (color: number) =>
    new T.MeshStandardMaterial({ color, flatShading: true, roughness: 0.93 });
  const skin = material(0x999080),
    gown = surface('linen', [91, 99, 83]),
    binding = material(0x373329),
    hood = surface('linen', [139, 137, 119]),
    dark = material(0x262a25);
  const limb = new T.SphereGeometry(1, 7, 5),
    block = new T.BoxGeometry(1, 1, 1);
  function part(
    parent: T.Object3D,
    geo: T.BufferGeometry,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    m.castShadow = true;
    parent.add(m);
    return m;
  }
  part(torso, limb, gown, -0.025, 1.42, -0.01, 0.224, 0.46, 0.147).rotation.x =
    0.28;
  part(
    torso,
    new T.CylinderGeometry(0.16, 0.24, 0.45, 7),
    gown,
    0,
    0.99,
    -0.045,
    1,
    1,
    1,
  );
  // The split smock hangs from a spinal splint. Uneven hem and pleats
  // create a recognisable profile independent of texture resolution.
  const skirt = new T.CylinderGeometry(0.18, 0.245, 0.7, 11, 3, true);
  const points = skirt.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      z = points.getZ(i),
      y = points.getY(i),
      angle = Math.atan2(z, x);
    points.setXYZ(
      i,
      x - 0.025 * (0.35 - y),
      y +
        (y < -0.3
          ? 0.09 * Math.sin(5 * angle) + 0.05 * Math.sin(3 * angle)
          : 0),
      z * 0.77,
    );
  }
  skirt.computeVertexNormals();
  gown.side = T.DoubleSide;
  part(torso, skirt, gown, 0, 1.18, -0.02, 1, 1, 1);
  part(torso, block, binding, 0, 1.45, -0.14, 0.073, 0.71, 0.058).rotation.x =
    0.18;
  for (let i = 0; i < 3; i++) {
    const harness = part(
      torso,
      new T.TorusGeometry(1, 0.091, 4, 12),
      binding,
      -0.015,
      1.25 + i * 0.15,
      0,
      0.223,
      0.149,
      0.16,
    );
    harness.rotation.x = 1.53;
    harness.rotation.y = 0.13 - i * 0.07;
    part(
      torso,
      block,
      hood,
      0.124,
      1.25 + i * 0.15,
      0.104,
      0.059,
      0.031,
      0.019,
    );
  }
  part(torso, limb, binding, 0.01, 1.71, 0.095, 0.098, 0.13, 0.1);
  const head = new T.Group();
  head.position.set(0.052, 1.89, 0.145);
  torso.add(head);
  const skull = new T.LatheGeometry(
    [
      new T.Vector2(0.031, -0.215),
      new T.Vector2(0.083, -0.159),
      new T.Vector2(0.109, -0.081),
      new T.Vector2(0.134, 0.03),
      new T.Vector2(0.147, 0.119),
      new T.Vector2(0.11, 0.185),
      new T.Vector2(0.01, 0.209),
    ],
    11,
  );
  part(head, skull, hood, 0, 0, 0, 0.92, 1, 1.01);
  const visor = part(
    head,
    limb,
    dark,
    -0.021,
    0.04,
    0.107,
    0.099,
    0.067,
    0.045,
  );
  visor.rotation.z = -0.3;
  part(
    head,
    limb,
    new T.MeshBasicMaterial({ color: 0xa7896f }),
    -0.045,
    0.046,
    0.149,
    0.012,
    0.009,
    0.005,
  );
  // Overlapping strips conceal the jaw. Clamshell plates are fastened off centre.
  for (let i = 0; i < 4; i++) {
    const wrap = part(
      head,
      new T.TorusGeometry(1, 0.16, 4, 11),
      i % 2 ? gown : hood,
      0,
      -0.071 - i * 0.033,
      0.009,
      0.112 - i * 0.009,
      0.125 - i * 0.009,
      0.085,
    );
    wrap.rotation.set(1.56, -0.22 + i * 0.08, 0);
  }
  // One side of the traction frame broke away. The remaining arc and
  // exposed leads cut an asymmetric silhouette against emergency lighting.
  const halo = part(
    head,
    new T.TorusGeometry(0.198, 0.015, 5, 13, 4.8),
    binding,
    0,
    0.018,
    -0.055,
    1,
    1.22,
    1,
  );
  halo.rotation.z = -0.66;
  part(
    head,
    block,
    binding,
    -0.129,
    -0.109,
    -0.052,
    0.023,
    0.3,
    0.032,
  ).rotation.z = -0.14;
  const cheek = part(head, limb, hood, 0.079, 0.004, 0.099, 0.053, 0.117, 0.04);
  cheek.rotation.z = -0.33;
  part(head, block, binding, 0.08, 0.065, 0.132, 0.022, 0.028, 0.016);
  // Leads terminate in a ceramic connector at the clavicle.
  const line = new T.CatmullRomCurve3([
    new T.Vector3(-0.125, 0.08, -0.04),
    new T.Vector3(-0.17, -0.1, 0.028),
    new T.Vector3(-0.19, -0.33, 0.005),
    new T.Vector3(-0.1, -0.43, -0.11),
  ]);
  part(
    head,
    new T.TubeGeometry(line, 12, 0.009, 4, false),
    dark,
    0,
    0,
    0,
    1,
    1,
    1,
  );
  const cuffs: T.Mesh[] = [];
  const arms: T.Group[] = [],
    legs: T.Group[] = [];
  for (const side of [-1, 1]) {
    const arm = new T.Group();
    arm.position.set(side * 0.2, side < 0 ? 1.48 : 1.61, 0.018);
    arm.scale.y = side < 0 ? 1.28 : 1.12;
    torso.add(arm);
    arms.push(arm);
    part(arm, limb, gown, 0, -0.15, 0, 0.085, 0.22, 0.085);
    part(arm, limb, skin, side * 0.035, -0.42, 0.036, 0.058, 0.24, 0.057);
    part(arm, limb, binding, side * 0.035, -0.58, 0.044, 0.062, 0.047, 0.06);
    part(arm, limb, skin, side * 0.035, -0.67, 0.056, 0.052, 0.115, 0.046);
    const strap = part(
      arm,
      block,
      binding,
      side * 0.07,
      -0.68,
      0.043,
      0.027,
      0.21,
      0.015,
    );
    cuffs.push(strap);
    for (let j = 0; j < 3; j++)
      part(
        arm,
        limb,
        skin,
        side * 0.03 + (j - 1) * 0.024,
        -0.79,
        0.062,
        0.013,
        0.082 - j * 0.009,
        0.016,
      );
    const leg = new T.Group();
    leg.position.set(side * 0.105, 0.88, -0.045);
    body.add(leg);
    legs.push(leg);
    part(leg, limb, dark, 0, -0.22, 0, 0.084, 0.265, 0.09);
    part(leg, limb, skin, 0.006, -0.57, 0, 0.056, 0.235, 0.062);
    part(leg, limb, dark, 0, -0.79, 0.045, 0.076, 0.074, 0.124);
  }
  const jitter = seeded(940);
  let phase = 0,
    nextLook = 0.8,
    look = 0.1;
  return {
    body,
    update(ai: PatientZero, dt: number) {
      const chase = ai.state === 'chase';
      const searching = ai.state === 'search' || ai.state === 'investigate',
        lunge = Math.min(1, ai.attack / 0.59);
      phase += dt * (ai.moving ? (chase ? 8.5 : 4.05) : 1.6);
      nextLook -= dt;
      if (nextLook <= 0) {
        look = (jitter() - 0.5) * (searching ? 1.65 : 0.66);
        nextLook = 0.38 + jitter() * 1.9;
      }
      head.rotation.y = T.MathUtils.damp(
        head.rotation.y,
        chase ? -0.08 : look,
        searching ? 8 : 5,
        dt,
      );
      head.rotation.x = -0.19 + 0.11 * Math.sin(phase * 0.7) + lunge * 0.34;

      body.position.set(ai.position.x, 0, ai.position.z);
      body.rotation.y = ai.heading;
      spine.position.y =
        0.98 + Math.sin(phase * 2) * (ai.moving ? 0.022 : 0.006);
      spine.rotation.x = T.MathUtils.damp(
        spine.rotation.x,
        ai.recovering
          ? 0.31
          : lunge * 0.16 + (chase ? 0.22 : searching ? 0.095 : 0.125),
        8,
        dt,
      );
      spine.rotation.z = 0.13 + Math.sin(phase) * 0.035;
      if (ai.mirroring) {
        head.rotation.y = 0;
        spine.rotation.x = -0.075;
      }
      torso.position.z = lunge * 0.1;
      if (ai.finalForm) {
        const hitch = Math.max(0, Math.sin(phase * 0.51) - 0.72);
        spine.rotation.z -= hitch * 0.75;
        head.rotation.x -= hitch * 0.81;
      }

      head.rotation.z = -0.3 + Math.sin(phase * 0.47) * 0.085;
      for (let i = 0; i < 2; i++) {
        const swing =
          Math.sin(phase + i * Math.PI) * (ai.moving ? 0.37 : 0.025);
        legs[i].rotation.x = swing;
        arms[i].rotation.x =
          -swing * (i === 0 ? 0.44 : 0.79) -
          (i === 0 ? 0.18 : 0.6) -
          lunge * (i === 0 ? 0.91 : 0.57);
        arms[i].rotation.z =
          (i === 0 ? -0.07 : 0.05) + 0.035 * Math.sin(phase * 0.52 + i);
        cuffs[i].rotation.x = 0.26 + Math.sin(phase + 0.6 * i) * 0.27;
      }
    },
  };
}
