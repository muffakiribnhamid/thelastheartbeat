import { MathUtils, type Vector3 } from 'three';
import type { Facility, Target } from '../world/facility';
import type { MonitorAudio } from '../audio/monitor';
import type { GameState } from './state';
import type { PatientZero } from '../monster/patient';
import { diesel, lift, station, landmark } from '../world/maintenance-plan';
import { distance } from '../monster/navigation';

export class MaintenanceEvents {
  private seen = new Set<string>();
  private clock = 0;
  private hiss = 0;
  private knock = 3;
  private ghostTime = 0;
  private ghostKind: 'arc' | 'water' | 'hall' | 'engine' = 'arc';
  private shutterClosed = false;
  lighting = 0.32;
  message = '';
  constructor(
    private world: Facility,
    private audio: MonitorAudio,
  ) {}
  reset(state: GameState) {
    this.seen.clear();
    this.clock = this.hiss = this.ghostTime = 0;
    this.knock = 3;
    this.message = '';
    this.shutterClosed = false;
    this.lighting = 0.32;
    const room = this.world.maintenance;
    room.sync(state.maintenance);
    room.ghost.visible = room.sparks.visible = false;
    room.shutter.rotation.y = 1.15;
  }
  noise(target: Target, state: GameState, ai: PatientZero) {
    const fault = target.id === 'testBus' && state.maintenance.fault > 0;
    const start = target.id === 'crank' && state.maintenance.running;
    if (fault || start) {
      ai.hear(target.position, fault ? 86 : 88);
      this.audio.ward?.play(fault ? 'impact' : 'door', target.position);
    } else if (target.id === 'testBus' && state.maintenance.routed) {
      const contactor = station(11, 13);
      this.audio.ward?.play('impact', contactor);
      ai.hear(contactor, 90);
    } else if (target.id === 'selector' || target.id === 'testBus')
      this.audio.ward?.play('relay', target.position);
  }
  update(
    dt: number,
    p: Vector3,
    state: GameState,
    ai: PatientZero,
    steady: boolean,
    reduced: boolean,
  ) {
    const m = state.maintenance,
      room = this.world.maintenance;
    const once = (name: string) => {
      if (this.seen.has(name)) return false;
      this.seen.add(name);
      return true;
    };
    const wasOnline = m.restored,
      wasFault = m.fault > 0;
    m.tick(dt);
    this.clock += dt;
    if (once('incoming breaker')) this.audio.ward?.play('door', station(7, 1));
    if (wasFault && m.fault === 0) room.sync(m);
    const start = m.running && !m.restored;
    ai.generatorAlert = start;
    if (start) {
      if (once('engine shadow')) {
        this.ghostKind = 'engine';
        this.ghostTime = 2.6;
      }
      if ((this.hiss -= dt) <= 0) {
        this.hiss = 7.3;
        ai.hear({ x: diesel.x, z: diesel.z + 1.2 }, 85);
        this.audio.ward?.play('impact', diesel);
      }
      room.steam.material.opacity = 0.24 + 0.1 * Math.sin(this.clock * 2);
    }
    if (!wasOnline && m.restored) {
      this.message =
        'FACILITY PA · Backup power restored. Maintenance elevator released.';
      this.audio.ward?.play('chime', p);
      this.audio.announce(
        'Backup power restored. Maintenance elevator released.',
        state.impaired,
      );
      this.ghostKind = 'hall';
      this.ghostTime = 3;
      const damper = station(11, 13);
      this.audio.ward?.play('door', damper);
      ai.hear(damper, 90);
    }
    if (distance(p, station(7, 6)) < 3 && once('arc')) {
      this.ghostKind = 'arc';
      this.ghostTime = 2.1;
      this.audio.ward?.play('relay', station(7, 9));
      ai.hear(station(7, 9), 17);
    }
    if (distance(p, room.sump) < 3.8 && once('reflection')) {
      this.ghostKind = 'water';
      this.ghostTime = 2.3;
      this.audio.ward?.play('step', station(1, 10));
    }
    if (distance(p, landmark('C')) < 4.6 && once('cell')) {
      this.shutterClosed = true;
      this.audio.ward?.play('door', room.shutter.position);
      this.audio.ward?.play('whisper', station(13, 8));
    }
    if (
      distance(p, room.panel) < 3 &&
      state.deaths > 0 &&
      once('terminal' + state.deaths)
    ) {
      this.message = [
        '',
        'Terminal · You were cleared for discharge yesterday.',
        'Terminal · Same carrier. Second pulse confirmed.',
        'Terminal · Subject Zero reports hearing your steps.',
        'Terminal · Your pulse now authorizes both restraints.',
      ][state.deaths];
    }
    if ((this.knock -= dt) <= 0) {
      const drip = Math.floor(this.clock / 5) % 3 !== 0;
      this.audio.ward?.play(
        drip ? 'drip' : state.deaths >= 2 ? 'whisper' : 'impact',
        drip ? room.sump : station(13, 11),
      );
      this.knock = drip ? 3.9 : 8.6;
    }
    this.ghostTime = Math.max(0, this.ghostTime - dt);
    room.ghost.visible = this.ghostTime > 0;
    const phantom =
      this.ghostKind === 'engine'
        ? { x: diesel.x + 1.52, z: diesel.z - 1.33 }
        : this.ghostKind === 'arc'
          ? station(7, 9)
          : this.ghostKind === 'hall'
            ? station(7, 16)
            : room.sump;
    room.ghost.position.set(
      phantom.x + (reduced ? 0 : 0.65 * Math.sin(this.ghostTime * 1.4)),
      this.ghostKind === 'water' ? 0.048 : 0,
      phantom.z,
    );
    room.ghost.scale.set(
      0.92,
      this.ghostKind === 'water' ? 1.1 : 1 + 0.045 * state.deaths,
      this.ghostKind === 'water' ? 0.024 : 1,
    );
    room.ghost.rotation.x = this.ghostKind === 'water' ? Math.PI / 2 : 0;
    room.shutter.rotation.y = MathUtils.damp(
      room.shutter.rotation.y,
      this.shutterClosed ? 0 : 1.15,
      4,
      dt,
    );
    room.drops.position.y = reduced
      ? 0.94
      : 1.67 - ((this.clock * 0.85) % 1) * 1.5;
    room.steam.position.y = reduced
      ? 1.72
      : 1.65 + 0.13 * Math.sin(this.clock * 0.76);
    room.spin(m);
    const arc =
      m.fault > 1.5 || (this.ghostKind === 'arc' && this.ghostTime > 1.5);
    room.sparks.visible = arc && !steady;
    const halfWave = Math.max(
      0,
      Math.sin(this.clock * 0.82) * Math.sin(this.clock * 1.47),
    );
    this.lighting = m.restored
      ? 0.91
      : 0.34 +
        (steady
          ? 0
          : (arc ? 0.32 : 0) -
            halfWave * (0.06 + 0.013 * state.deaths) +
            (start ? 0.14 * halfWave : 0));
    if (!steady && this.clock < 1.4)
      this.lighting =
        this.clock < 0.46
          ? 0.9 - (0.73 * this.clock) / 0.46
          : 0.17 + (0.17 * (this.clock - 0.46)) / 0.94;
    if (
      !m.restored &&
      !steady &&
      !start &&
      distance(p, room.panel) < 4 &&
      Math.floor(this.clock) % 16 === 12
    )
      room.sparks.visible = true;
  }
}
