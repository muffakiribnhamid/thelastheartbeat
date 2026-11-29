import { PerspectiveCamera, MathUtils } from 'three';
import { GameState } from '../game/state';
import { canStand, type Bounds } from './collision';

export class Controller {
  keys = new Set<string>();
  yaw = 0;
  pitch = 0;
  bob = 0;
  moving = false;
  sprinting = false;
  crouched = false;
  sensitivity = 1;
  reducedMotion = false;
  stamina = 1;
  private winded = false;
  hidden = false;
  constructor(
    readonly camera: PerspectiveCamera,
    readonly walls: Bounds[],
    readonly state: GameState,
  ) {
    camera.rotation.order = 'YXZ';
  }
  spawn() {
    const floor = this.state.floor;
    this.camera.position.set(floor.spawnX, 1.67, floor.offset + floor.spawnZ);
    this.yaw = 0;
    this.pitch = 0;
    this.bob = 0;
    this.stamina = 1;
    this.winded =
      this.hidden =
      this.moving =
      this.sprinting =
      this.crouched =
        false;
    this.camera.rotation.set(0, 0, 0, 'YXZ');
    this.keys.clear();
  }
  look(dx: number, dy: number) {
    this.yaw -= dx * 0.002 * this.sensitivity;
    this.pitch = MathUtils.clamp(
      this.pitch - dy * 0.002 * this.sensitivity,
      -1.35,
      1.35,
    );
  }
  update(dt: number) {
    const has = (key: string) => Number(this.keys.has(key));
    let x = has('KeyD') - has('KeyA'),
      z = has('KeyS') - has('KeyW');
    const length = this.hidden ? 0 : Math.hypot(x, z);
    this.moving = length > 0;
    this.crouched =
      this.hidden ||
      this.keys.has('KeyC') ||
      this.keys.has('ControlLeft') ||
      this.keys.has('ControlRight');
    this.sprinting =
      this.state.canSprint &&
      !this.winded &&
      this.moving &&
      !this.crouched &&
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'));
    this.stamina = MathUtils.clamp(
      this.stamina + dt * (this.sprinting ? -0.22 : 0.14),
      0,
      1,
    );
    if (this.stamina <= 0) this.winded = true;
    if (this.stamina >= 0.38) this.winded = false;
    const speed =
      (this.crouched ? 1.25 : this.sprinting ? 4.1 : 2.45) *
      (this.state.impaired ? 0.76 : 1);
    if (this.hidden) {
      x = 0;
      z = 0;
    }
    if (length) {
      x = (x * speed * dt) / length;
      z = (z * speed * dt) / length;
    }
    const dx = x * Math.cos(this.yaw) + z * Math.sin(this.yaw),
      dz = -x * Math.sin(this.yaw) + z * Math.cos(this.yaw);
    const p = this.camera.position;
    if (canStand(p.x + dx, p.z, this.walls)) p.x += dx;
    if (canStand(p.x, p.z + dz, this.walls)) p.z += dz;
    this.bob += this.moving ? dt * speed * 3 : 0;
    p.y = MathUtils.damp(
      p.y,
      (this.crouched ? 1.02 : 1.67) +
        (this.moving && !this.reducedMotion ? Math.sin(this.bob) * 0.025 : 0),
      12,
      dt,
    );
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
}
