import { PerspectiveCamera, Raycaster, Vector3, type Scene } from 'three';
import type { Facility, Target } from '../world/facility';
import type { GameState } from './state';

export function aimedTarget(
  camera: PerspectiveCamera,
  scene: Scene,
  facility: Facility,
  state: GameState,
): Target | undefined {
  const forward = camera.getWorldDirection(new Vector3());
  const ray = new Raycaster();
  let best: Target | undefined,
    score = -1;
  for (const item of facility.targets) {
    if (
      !item.mesh.visible ||
      (item.id === 'breaker' && state.powered) ||
      (item.id === 'lock' && state.unlocked) ||
      (item.id === 'lab' && state.lab) ||
      (item.id === 'generator' && state.generator) ||
      (item.id === 'console' && state.exit) ||
      (item.id === 'purge' && (state.level !== 1 || state.purged)) ||
      (item.id === 'dispatch' && (state.level !== 2 || state.liftCalled))
    )
      continue;
    const delta = item.position.clone().sub(camera.position),
      distance = delta.length();
    if (distance > 2.35) continue;
    const aim = delta.normalize().dot(forward);
    if (aim < 0.952 || aim < score) continue;
    ray.set(camera.position, delta);
    ray.far = distance;
    if (
      ray
        .intersectObjects(
          (state.level === 3
            ? facility.basementGroup.children
            : state.level === 4
              ? facility.finalGroup.children
              : scene.children
          ).filter((object) => object.type === 'Mesh' && object.visible),
          false,
        )
        .some(
          (hit) =>
            hit.object !== item.mesh &&
            hit.object.type === 'Mesh' &&
            hit.distance < distance - 0.22,
        )
    )
      continue;
    best = item;
    score = aim;
  }
  return best;
}

export function interact(target: Target, state: GameState, facility: Facility) {
  switch (target.id) {
    case 'command':
    case 'master':
    case 'cellLog':
    case 'archive':
    case 'zeroTrace':
    case 'hostTrace':
    case 'core':
    case 'transferRelay':
    case 'surfaceRelay':
    case 'exitBar': {
      if (state.level !== 4) return 'Command circuit offline.';
      const result = state.final.operate(target.id, state.card);
      if (target.id === 'master' && state.final.master)
        target.mesh.visible = false;
      if (
        (target.id === 'cellLog' && state.final.cell) ||
        (target.id === 'archive' && state.final.truth)
      )
        state.documents.add(target.label);
      return result;
    }
    case 'fuse':
    case 'inspect':
    case 'selector':
    case 'testBus':
    case 'crank': {
      if (state.level !== 3) return 'Maintenance bus offline.';
      const message = state.maintenance.operate(target.id, target.slot);
      facility.maintenance.sync(state.maintenance);
      return message;
    }
    case 'breaker':
      state.powered = true;
      facility.lever.rotation.z = 0.68;
      return 'Ward circuit restored.';
    case 'card':
      state.card = true;
      facility.card.visible = facility.badge.visible = false;
      return 'Security keycard acquired. Restricted laboratory clearance.';
    case 'lock':
      if (!state.generator)
        return 'Control room offline. Backup generator required.';
      state.unlocked = true;
      return 'Access granted. Isolation seal releasing.';
    case 'lab':
      if (!state.card) return 'Access denied. Security keycard required.';
      state.lab = true;
      return 'Laboratory unsealed.';
    case 'generator':
      if (!state.lab) return 'Restricted laboratory access required.';
      state.generator = true;
      return 'Backup generator online. Control room supplied.';
    case 'console':
      if (!state.unlocked) return 'Control room clearance required.';
      state.exit = true;
      return 'Emergency exit released.';
    case 'purge':
      if (state.level !== 1) return 'Valve isolated.';
      state.purged = true;
      return 'Pressure equalized. The airlock is open.';
    case 'dispatch':
      if (state.level !== 2 || !state.card)
        return 'Security clearance required.';
      state.liftCalled = true;
      return 'Surface lift ready. Board through the green doors.';
    case 'hide':
      return 'Sheltered. Press interact to leave.';
    case 'record':
      state.documents.add(target.label);
      if (target.entry)
        return state.deaths >= 2 && target.echo ? target.echo : target.entry;
      if (state.deaths >= 3)
        return '0017 · New admission photo rejected. Facial landmarks match Patient Zero.';
      return 'Patient 0017 · No vital signs for six minutes. Subject requested water at 03:14.';
  }
}
