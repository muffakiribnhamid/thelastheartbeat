import * as T from 'three';
import type { Facility } from './facility';
import type { GameState } from '../game/state';
import type { MonitorAudio } from '../audio/monitor';
import { sign } from './surfaces';

// Only scenery belongs to this sequence. Gate flags, targeting and navigation stay
// under the survival controller even when the ward appears to lose power.
export class WardEvents {
  private seen = new Set<string>();
  private shadow = new T.Group();
  private leaf: T.Mesh;
  private inscription: T.Mesh;
  private wristband: T.Mesh;
  private silhouetteTime = 0;
  private crossing = 0;
  private blackout = 0;
  private blind = 0;
  private poweredBefore = false;
  private image: T.MeshBasicMaterial;
  constructor(
    private world: Facility,
    scene: T.Scene,
    private audio: MonitorAudio,
  ) {
    this.image = world.crt.material as T.MeshBasicMaterial;
    const charcoal = new T.MeshBasicMaterial({ color: 0x1a211c });
    const shape = new T.SphereGeometry(1, 6, 5);
    for (const [x, y, w, h] of [
      [0, 1.79, 0.11, 0.17],
      [0.02, 1.4, 0.21, 0.32],
      [-0.21, 1.15, 0.05, 0.35],
      [0.2, 1.12, 0.05, 0.38],
      [-0.1, 0.63, 0.071, 0.4],
      [0.11, 0.63, 0.06, 0.39],
    ]) {
      const m = new T.Mesh(shape, charcoal);
      m.scale.set(w, h, 0.075);
      m.position.set(x, y, 0);
      this.shadow.add(m);
    }
    scene.add(this.shadow);
    this.shadow.visible = false;
    this.leaf = new T.Mesh(
      new T.BoxGeometry(0.055, 2.46, 1.23),
      new T.MeshStandardMaterial({ color: 0x758073, roughness: 0.85 }),
    );
    this.leaf.position.set(-2.76, 1.25, 4.16);
    scene.add(this.leaf);
    this.inscription = sign(
      '0017    /    CARRIER MATCH',
      1.58,
      0.16,
      '#251c19',
      '#ce876c',
    );
    this.inscription.position.set(-1.2, 1.74, -9.31);
    scene.add(this.inscription);
    this.wristband = new T.Mesh(
      new T.TorusGeometry(0.085, 0.017, 4, 12, 5.4),
      new T.MeshStandardMaterial({ color: 0x935848, roughness: 0.78 }),
    );
    this.wristband.rotation.set(0.21, 0.17, 0.81);
    this.wristband.position.set(0.37, 1.2, 0.27);
    scene.add(this.wristband);
    this.reset();
  }
  reset() {
    this.seen.clear();
    this.crossing = this.blackout = this.silhouetteTime = this.blind = 0;
    this.poweredBefore = false;
    this.shadow.visible =
      this.world.details.silhouette.visible =
      this.inscription.visible =
        false;
    this.wristband.visible = false;
    this.leaf.position.z = 4.16;
    this.image.color.setScalar(0.58);
  }
  update(dt: number, p: T.Vector3, state: GameState, steady: boolean) {
    const once = (id: string, condition: boolean) => {
      if (!condition || this.seen.has(id)) return false;
      this.seen.add(id);
      return true;
    };
    if (once('monitor', p.z < -1.8)) {
      if (!steady) this.image.color.setRGB(1.15, 1.49, 1.17);
      this.audio.ward?.play('relay', { x: 0.99, z: -1.98 });
    }
    if (once('crossing', p.z < -2.7 && p.x > -2.9 && p.x < 2.9))
      this.crossing = 1.75;
    if (once('door', p.z < -4.4)) {
      this.blind = 1;
      this.audio.ward?.play('door', { x: -2.8, z: 2.8 });
    }
    if (once('glass', p.x > 3.65 && p.z < -8)) this.silhouetteTime = 5.2;
    if (once('echo', p.x < -5.0 && p.z < -8.6))
      this.audio.ward?.play('step', { x: -5.6, z: p.z + 2.8 });
    if (state.generator && !this.poweredBefore) {
      this.blackout = 1.95;
      this.poweredBefore = true;
      this.audio.ward?.play('relay', { x: 7.1, z: -10.2 });
    }
    this.crossing = Math.max(0, this.crossing - dt);
    this.shadow.visible = this.crossing > 0;
    this.shadow.position.set(3.2 - this.crossing * 3.65, 0.035, -14.25);
    this.silhouetteTime = Math.max(0, this.silhouetteTime - dt);
    this.world.details.silhouette.visible =
      this.silhouetteTime > 0 || state.deaths >= 3;
    this.inscription.visible = state.deaths >= 1;
    this.wristband.visible = state.deaths >= 2;
    this.leaf.position.z = T.MathUtils.damp(
      this.leaf.position.z,
      this.blind ? 2.8 : 4.16,
      4,
      dt,
    );
    this.blackout = Math.max(0, this.blackout - dt);
    // The emergency circuit and floor reflectors always survive the outage.
    return steady
      ? 1
      : 1 - 0.76 * Math.min(1, this.blackout * 2, (1.95 - this.blackout) * 3);
  }
}
