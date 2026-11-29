import { Vector3, type PerspectiveCamera } from 'three';
import type { GameState } from '../game/state';
import { levels } from '../game/levels';
import { distance, type Navigation } from '../monster/navigation';
import { clearSegment, type Point } from '../player/collision';
import type { Facility, Target } from '../world/facility';
import { bay, lift, plan, station } from '../world/maintenance-plan';

const origin = station(-0.5, plan.length - 0.5);
const unit = 12;
const finalOffset = levels[4].offset;
const finalOrigin = { x: -18.75, z: finalOffset - 45.2 };
const finalScale = 4.8;

export function routeGuide(
  root: HTMLElement,
  marker: HTMLElement,
  world: Facility,
  nav: Navigation,
) {
  const { targets } = world;
  const canvas = root.querySelector('canvas')!;
  const hint = root.querySelector('small')!;
  const ctx = canvas.getContext('2d')!;
  const lockers = targets.filter(
    (t) =>
      t.id === 'hide' &&
      t.position.z >= origin.z &&
      t.position.z < origin.z + plan.length * bay,
  );
  const floor = document.createElement('canvas');
  floor.width = plan[0].length * unit;
  floor.height = plan.length * unit;
  canvas.width = floor.width * 2;
  canvas.height = floor.height * 2;
  ctx.scale(2, 2);
  const ink = floor.getContext('2d')!;
  ink.fillStyle = '#36453e';
  plan.forEach((row, r) =>
    [...row].forEach((cell, c) => {
      if (cell !== '#')
        ink.fillRect(c * unit, (plan.length - 1 - r) * unit, unit, unit);
    }),
  );

  const sectorPlan = document.createElement('canvas');
  sectorPlan.width = floor.width;
  sectorPlan.height = floor.height;
  const mapInk = sectorPlan.getContext('2d')!;
  mapInk.setTransform(
    finalScale,
    0,
    0,
    finalScale,
    -finalOrigin.x * finalScale,
    -finalOrigin.z * finalScale,
  );
  mapInk.fillStyle = '#36453e';
  mapInk.fillRect(-16, finalOffset - 43.4, 32, 46.8);
  mapInk.fillStyle = '#101814';
  for (const wall of world.walls) {
    if (
      wall.maxZ < finalOrigin.z ||
      wall.minZ > finalOffset + 4 ||
      !wall.active ||
      world.sector.shutters.some((s) => s.block === wall)
    )
      continue;
    mapInk.fillRect(
      wall.minX,
      wall.minZ,
      Math.max(0.35, wall.maxX - wall.minX),
      Math.max(0.35, wall.maxZ - wall.minZ),
    );
  }

  let final = false;
  const mapX = (p: Point) =>
    final
      ? (p.x - finalOrigin.x) * finalScale
      : ((p.x - origin.x) * unit) / bay;
  const mapY = (p: Point) =>
    final
      ? (p.z - finalOrigin.z) * finalScale
      : ((p.z - origin.z) * unit) / bay;
  const arrival = new Vector3(0, 1.3, finalOffset - 3.6);
  const heading = root.querySelector('b')!;
  let previousSeals = -1;
  const finalTargets = targets.filter(
    (t) => t.position.z >= finalOrigin.z && t.position.z <= finalOffset + 4,
  );
  const projected = new Vector3();
  let previousGoal: Point | undefined;
  let lastStart: Point = { x: Infinity, z: Infinity };
  let route: Point[] = [];
  let wasHidden = false;
  let selected: Target | undefined;
  const elevator = new Vector3(lift.x, 1.4, lift.z);
  const outsideLift = { x: lift.x, z: lift.z + bay };
  function draw(
    p: Point,
    yaw: number,
    goal: Point,
    state: GameState,
    hidden: boolean,
  ) {
    ctx.clearRect(0, 0, floor.width, floor.height);
    ctx.drawImage(final ? sectorPlan : floor, 0, 0);
    if (final) {
      ctx.fillStyle = '#ef856e';
      for (const shutter of world.sector.shutters) {
        if (shutter.block.active)
          ctx.fillRect(
            mapX(shutter.m.position) - 7,
            mapY(shutter.m.position) - 1.5,
            14,
            3,
          );
      }
    }
    if (!hidden && route.length) {
      ctx.beginPath();
      ctx.moveTo(mapX(p), mapY(p));
      for (const q of route) ctx.lineTo(mapX(q), mapY(q));
      ctx.lineWidth = 2.3;
      ctx.strokeStyle = '#ffd487';
      ctx.stroke();
    }
    if (!final)
      for (const t of targets) {
        if (t.id !== 'fuse' || state.maintenance.collected[t.slot!]) continue;
        ctx.fillStyle = '#cbd9ce';
        ctx.fillRect(mapX(t.position) - 2, mapY(t.position) - 2, 4, 4);
      }
    const x = mapX(goal),
      y = mapY(goal);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#1c261f';
    ctx.fillRect(-3.8, -3.8, 7.6, 7.6);
    ctx.strokeStyle = '#ffd487';
    ctx.lineWidth = 2;
    ctx.strokeRect(-3.8, -3.8, 7.6, 7.6);
    ctx.restore();
    ctx.save();
    ctx.translate(mapX(p), mapY(p));
    ctx.rotate(-yaw);
    ctx.beginPath();
    ctx.moveTo(0, -6.2);
    ctx.lineTo(4.9, 4.6);
    ctx.lineTo(0, 2.6);
    ctx.lineTo(-4.9, 4.6);
    ctx.closePath();
    ctx.strokeStyle = '#081410';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#abffe7';
    ctx.fill();
    ctx.restore();
  }
  return {
    visible(level: number) {
      root.hidden = level < 3;
      marker.hidden = true;
      const enteringFinal = level === 4;
      if (enteringFinal !== final || root.hidden) previousGoal = undefined;
      final = enteringFinal;
      heading.textContent = final ? '05 / COMMAND' : 'B4 / ROUTE';
      root.setAttribute(
        'aria-label',
        final ? 'Central command route map' : 'Maintenance route map',
      );
    },
    update(
      state: GameState,
      camera: PerspectiveCamera,
      yaw: number,
      hidden: boolean,
      aimed?: Target,
    ) {
      const p = camera.position;
      const stop = final
        ? { id: state.final.nextStop, slot: undefined }
        : state.maintenance.nextStop;
      const candidates = final
        ? finalTargets.filter((item) => item.id === stop.id)
        : [];
      let t = final
        ? candidates[0]
        : targets.find(
            (item) => item.id === stop.id && item.slot === stop.slot,
          );
      if (stop.id === 'shelter')
        t = lockers.reduce((best, item) =>
          distance(p, item.position) < distance(p, best.position) ? item : best,
        );
      const walkGoal = final ? arrival : elevator;
      const approach =
        !final && !t && world.maintenance.gate.block.active
          ? outsideLift
          : (t?.position ?? walkGoal);
      const seals = final
        ? world.sector.shutters.filter((s) => s.block.active).length
        : 0;
      if (
        previousGoal !== approach ||
        wasHidden !== hidden ||
        previousSeals !== seals ||
        distance(p, lastStart) > 0.55
      ) {
        // The sump pedestal is approached from the east. The surface bar faces north.
        const routeTo = (item?: Target) => {
          if (!item) return nav.path(p, approach, 0.26);
          const sump = item.id === 'fuse' && item.slot === 1;
          const offsetZ =
            item.id === 'exitBar' ? -1.25 : final ? 1.3 : sump ? 0.24 : 1.02;
          return nav.path(
            p,
            {
              x: item.position.x + (sump ? 1.1 : 0),
              z: item.position.z + offsetZ,
            },
            0.26,
          );
        };
        route = hidden ? [] : routeTo(t);
        selected = t;
        if (!hidden && candidates.length > 1) {
          // Both wings have relay controls. Choose the shorter walk with the actual
          // shutter positions, including when a shutter closes while standing still.
          const length = (path: Point[]) =>
            path.length
              ? path.reduce(
                  (sum, q, i) => sum + distance(i ? path[i - 1] : p, q),
                  0,
                )
              : Infinity;
          for (const other of candidates.slice(1)) {
            const alternative = routeTo(other);
            if (length(alternative) < length(route)) {
              selected = other;
              route = alternative;
            }
          }
        }
        previousGoal = approach;
        previousSeals = seals;
        wasHidden = hidden;
        lastStart = { x: p.x, z: p.z };
      }
      t = selected;
      const goal = t?.position ?? walkGoal;
      draw(p, yaw, goal, state, hidden);
      marker.hidden = true;
      let tip = 'Follow the gold route';
      if (hidden)
        tip =
          !final && state.maintenance.restored
            ? 'Leave cover for the lift'
            : 'Stay hidden or leave cover';
      else if (distance(p, goal) < 3.8) {
        if (t) {
          tip = aimed === t ? 'Press E or tap Use' : 'Face the gold diamond';
          camera.updateMatrixWorld();
          projected.copy(goal).project(camera);
          if (
            Math.abs(projected.x) < 0.94 &&
            Math.abs(projected.y) < 0.9 &&
            projected.z >= -1 &&
            projected.z <= 1 &&
            clearSegment(p, goal, nav.walls, 0, p.y, goal.y)
          ) {
            marker.style.left = 50 + projected.x * 50 + '%';
            marker.style.top = 50 - projected.y * 50 + '%';
            marker.hidden = false;
          } else {
            const bearing = Math.atan2(p.x - goal.x, p.z - goal.z) - yaw;
            const turn = Math.atan2(Math.sin(bearing), Math.cos(bearing));
            if (Math.abs(turn) > 0.35)
              tip =
                turn > 0
                  ? 'Turn left toward the goal'
                  : 'Turn right toward the goal';
            else
              tip =
                goal.y < p.y
                  ? 'Look down toward the goal'
                  : 'Look up toward the goal';
          }
          if (t.id === 'exitBar' && !state.final.ready)
            tip = 'Wait for the pressure seal';
        } else
          tip = final ? 'Walk out of the elevator' : 'Walk inside the elevator';
      }
      if (hint.textContent !== tip) hint.textContent = tip;
    },
  };
}
