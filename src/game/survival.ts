import { FinalSequence } from './final-sequence';
import { generatorSeconds } from './maintenance';
import { MaintenanceEvents } from './maintenance-events';
import { lift, station } from '../world/maintenance-plan';
import { WardEvents } from '../world/anomalies';
import { BedsideTrace } from '../ui/trace';
import { MathUtils, Vector3 } from 'three';
import type { Facility, Target } from '../world/facility';
import type { Controller } from '../player/controller';
import { Navigation, distance } from '../monster/navigation';
import { PatientZero } from '../monster/patient';
import { patientFigure } from '../monster/figure';
import { MonitorAudio } from '../audio/monitor';
import { GameState, losses } from './state';
import { Vitals } from './vitals';
import type { pipeline } from '../render/pipeline';

export class Survival {
  readonly final: FinalSequence;
  readonly ai: PatientZero;
  readonly maintenance: MaintenanceEvents;
  transferTime = 0;
  readonly events: WardEvents;
  wardPower = 1;
  steadyLights = false;
  private ecg = new BedsideTrace(
    document.querySelector<SVGPathElement>('#resus-trace path')!,
  );
  readonly vitals = new Vitals();
  private figure: ReturnType<typeof patientFigure>;
  private step = 0;
  private deathTime = 0;
  private deathBpm = 72;
  private flat = false;
  private revived = false;
  private entry = new Vector3();
  private cover = document.getElementById('locker-view')!;
  private bedside = document.getElementById('resuscitation')!;
  private trace = document.getElementById('resus-trace')!;
  private report = document.getElementById('resus-report')!;
  private rate = document.getElementById('resus-rate')!;
  constructor(
    readonly state: GameState,
    readonly player: Controller,
    readonly world: Facility,
    readonly render: ReturnType<typeof pipeline>,
    readonly audio: MonitorAudio,
  ) {
    this.final = new FinalSequence(state, world, player, render, audio);
    this.maintenance = new MaintenanceEvents(world, audio);
    this.events = new WardEvents(world, render.scene, audio);
    this.ai = new PatientZero(new Navigation(world.walls));
    this.figure = patientFigure(render.scene);
  }
  arrive() {
    const held = [...this.player.keys];
    this.player.spawn();
    held.forEach((key) => this.player.keys.add(key));
    this.world.setLevelLighting(this.state.level);
    this.ai.reset(this.state.level);
    this.figure.update(this.ai, 0);
    this.figure.body.visible = true;
    this.audio.ward?.location(this.state.level === 3, this.state.floor.offset);
    this.wardPower = this.state.level === 3 ? 0.34 : 1;
    if (this.state.level === 3) this.maintenance.reset(this.state);
    if (this.state.level === 4) this.final.reset();
    this.step = 0;
  }
  reset() {
    this.final.reset();
    this.audio.ward?.proximityMix(1);
    this.world.setLevelLighting(0);
    this.audio.ward?.location(false, 0);
    this.events.reset();
    this.wardPower = 1;
    this.audio.ward?.reset();
    this.player.spawn();
    this.ai.reset(this.state.level);
    this.vitals.reset();
    this.step = this.deathTime = 0;
    this.flat = this.revived = false;
    for (const gate of this.world.gates) {
      gate.mesh.position.y = gate.base;
      gate.block.active = true;
    }
    this.ai.nav.refresh();
    this.world.card.visible = this.world.badge.visible = true;
    this.world.lever.rotation.z = 0;
    this.cover.hidden = this.bedside.hidden = true;
    this.figure.body.visible = true;
    this.render.shader.uniforms.damage.value =
      this.render.shader.uniforms.pulse.value = 0;
    this.audio.muffle(false);
  }
  title() {
    this.world.setLevelLighting(0);
    this.audio.ward?.location(false, 0);
    this.events.reset();
    this.wardPower = 1;
    this.figure.body.visible = false;
    this.cover.hidden = this.bedside.hidden = true;
    this.render.shader.uniforms.damage.value =
      this.render.shader.uniforms.pulse.value = 0;
    this.audio.muffle(false);
  }
  hide(target: Target) {
    if (this.ai.state === 'chase' && this.ai.sees)
      return 'It saw you. Break line of sight first.';
    this.entry.copy(this.player.camera.position);
    this.player.camera.position.set(
      target.position.x - 0.24,
      1.02,
      target.position.z - 0.4,
    );
    this.player.yaw = Math.PI;
    this.player.pitch = 0;
    this.player.hidden = true;
    this.player.keys.clear();
    this.cover.hidden = false;
    return this.state.level === 4
      ? 'Inside the isolation cabinet.'
      : this.state.level === 3
        ? 'Inside the service locker.'
        : 'Inside the linen locker.';
  }
  leave() {
    this.player.camera.position.copy(this.entry);
    this.player.hidden = false;
    this.cover.hidden = true;
    this.ai.hear(this.entry, 3.0);
  }
  private gates(dt: number) {
    let changed = false;
    for (const gate of this.world.gates) {
      if (
        !this.state[gate.key] ||
        (gate.key === 'backupPower' && this.state.level !== 3)
      )
        continue;
      if (gate.mesh.position.y === gate.base)
        this.audio.ward?.play('door', gate.mesh.position);
      gate.mesh.position.y = MathUtils.damp(
        gate.mesh.position.y,
        4.15,
        gate.key === 'backupPower' ? 0.85 : 2.7,
        dt,
      );
      if (gate.block.active && gate.mesh.position.y >= 3.42) {
        gate.block.active = false;
        changed = true;
      }
    }
    if (changed) this.ai.nav.refresh();
  }
  update(dt: number, flash: boolean, fx: boolean, elapsed: number) {
    this.player.update(dt);
    this.gates(dt);
    const p = this.player.camera.position;
    if (this.state.level === 0)
      this.wardPower = this.events.update(dt, p, this.state, this.steadyLights);
    if (this.state.level === 3) {
      this.maintenance.update(
        dt,
        p,
        this.state,
        this.ai,
        this.steadyLights,
        this.player.reducedMotion,
      );
      this.wardPower = this.maintenance.lighting;
    }
    if (this.state.level === 4)
      this.final.update(
        dt,
        elapsed,
        this.ai,
        this.vitals.pulse,
        this.steadyLights,
      );
    if (this.player.moving && !this.player.hidden) {
      this.step -= dt;
      if (this.step <= 0) {
        const noise = this.player.sprinting
          ? 11
          : this.player.crouched
            ? 1.35
            : 4.2;
        this.audio.footstep(
          this.player.crouched ? 0.12 : this.player.sprinting ? 0.68 : 0.39,
          p.x < -3
            ? p.z < -7.5
              ? 'grate'
              : 'linen'
            : p.z < -19
              ? 'grate'
              : 'tile',
        );
        this.ai.hear(p, noise, true);
        this.step = this.player.sprinting
          ? 0.31
          : this.player.crouched
            ? 0.78
            : 0.52;
      }
    } else this.step = 0;
    const caught = this.ai.update(
      dt,
      {
        x: p.x,
        z: p.z,
        eye: p.y,
        yaw: this.player.yaw,
        hidden: this.player.hidden,
        crouched: this.player.crouched,
        light: flash,
      },
      this.state.deaths,
    );
    this.figure.update(this.ai, dt);
    this.audio.ward?.update(
      this.ai,
      dt,
      this.state.level === 3
        ? this.state.maintenance.running
        : this.state.generator,
      this.state.level === 3
        ? 0.25 + (0.75 * this.state.maintenance.elapsed) / generatorSeconds
        : 1,
    );
    this.audio.listen(p.x, p.y, p.z, this.player.yaw, this.player.pitch);
    if (
      this.vitals.update(
        dt,
        distance(p, this.ai.position),
        this.ai.state === 'chase',
        this.player.sprinting || this.ai.generatorAlert || this.ai.finalPursuit,
      )
    )
      this.audio.beat();
    const uniforms = this.render.shader.uniforms;
    uniforms.pulse.value = fx ? this.vitals.pulse : 0;
    uniforms.damage.value = this.state.distorted
      ? this.state.impaired
        ? 1
        : 0.72
      : 0;
    if (fx && this.state.distorted)
      this.player.camera.rotation.z =
        Math.sin(elapsed * 1.3) * 0.006 + Math.sin(elapsed * 0.61) * 0.004;
    if (caught && this.state.die()) {
      this.player.keys.clear();
      this.player.hidden = false;
      this.cover.hidden = true;
      this.deathTime = 0;
      this.deathBpm = this.vitals.bpm;
      this.flat = this.revived = false;
      this.ecg.reset();
      this.audio.stopAnnouncement();
      this.audio.ward?.active(false);
      this.audio.powerHum(false);
      this.render.flashlight.visible = false;
      this.bedside.hidden = false;
      this.bedside.style.opacity = '0';
      this.report.textContent = 'Cardiac arrest detected';
      this.trace.classList.remove('flat');
      document.getElementById('resus-cycle')!.textContent =
        'RESUSCITATION  /  ' + String(this.state.deaths).padStart(2, '0');
      return true;
    }
    return false;
  }
  boardLift() {
    this.transferTime = 0;
    this.player.keys.clear();
    this.ai.hear(station(7, 18), 120);
    this.audio.ward?.play('chime', lift);
    this.player.camera.position.set(lift.x, 1.67, lift.z - 0.12);
    this.player.yaw = Math.PI;
    this.player.pitch = 0;
    this.player.camera.rotation.set(0, Math.PI, 0, 'YXZ');
  }
  transfer(dt: number) {
    const previous = this.transferTime;
    this.transferTime += dt;
    const gate = this.world.maintenance.gate,
      t = this.transferTime;
    // The real patient continues along the approach. Contact inside the car is safe.
    const outside = station(7, 18);
    this.ai.update(
      dt,
      { ...outside, eye: 1.65, crouched: false, hidden: false, light: true },
      this.state.deaths,
    );
    this.figure.update(this.ai, dt);
    if (previous < 1.1 && t >= 1.1) this.audio.ward?.play('door', lift);
    if (t > 1.1) {
      gate.mesh.position.y = Math.max(gate.base, 4.15 - (t - 1.1) * 2.35);
      if (gate.mesh.position.y < 3.42) gate.block.active = true;
    }
    // A second outline appears in the lift glass when the patient is still far away.
    const echo = this.world.maintenance.ghost;
    echo.visible = t < 2.25 && distance(this.ai.position, lift) > 7;
    echo.scale.set(1, 1.12, 1);
    echo.rotation.x = 0;
    echo.position.set(0.2, 0, lift.z + Math.max(1.42, 7.8 - t * 3));
    this.audio.listen(lift.x, 1.67, lift.z, Math.PI, 0);
    return t >= 5.4;
  }
  // The final second is deliberately silent before the restart impulse.
  cinematic(dt: number): 'waiting' | 'awake' | 'terminal' {
    this.deathTime += dt;
    const t = this.deathTime;
    this.bedside.style.opacity = String(
      MathUtils.clamp((t - 0.18) / 0.66, 0, 1),
    );
    if (t < 0.6 && !this.player.reducedMotion) {
      const p = this.player.camera.position,
        q = this.ai.position,
        target = Math.atan2(p.x - q.x, p.z - q.z);
      const yaw = this.player.camera.rotation.y;
      this.player.camera.rotation.y +=
        Math.atan2(Math.sin(target - yaw), Math.cos(target - yaw)) *
        (1 - Math.exp(-dt * 11));
      this.player.camera.rotation.x = MathUtils.damp(
        this.player.camera.rotation.x,
        0.19,
        8,
        dt,
      );
      this.figure.update(this.ai, dt);
    }
    if (t < 2.35) {
      this.vitals.bpm = Math.max(0, this.deathBpm * (1 - t / 2.35));
      const beat = this.vitals.tick(dt);
      if (beat) this.audio.beat();
      this.ecg.update(dt, beat, true);
      this.rate.textContent = String(Math.round(this.vitals.bpm)).padStart(
        2,
        '0',
      );
      this.trace.style.setProperty(
        '--period',
        String(60 / Math.max(20, this.vitals.bpm)) + 's',
      );
      this.player.camera.rotation.z = this.player.reducedMotion
        ? 0
        : Math.min(0.12, t * 0.09);
      if (t > 1)
        this.report.textContent =
          this.state.final.choice === 'freedom'
            ? 'Implant disconnected. No return signal.'
            : 'Resurrection protocol activated';
      return 'waiting';
    }
    if (!this.flat) {
      this.flat = true;
      this.audio.flatline();
      this.rate.textContent = '00';
      this.trace.classList.add('flat');
      this.report.textContent = 'Asystole · No spontaneous rhythm';
    }
    if (t < 4.1) {
      this.ecg.update(dt, false, false);
      return 'waiting';
    }
    if (this.state.terminalArrest) {
      this.state.mode = 'gameover';
      this.bedside.hidden = true;
      return 'terminal';
    }
    if (!this.revived) {
      this.revived = true;
      this.state.resurrections++;
      this.player.spawn();
      this.ai.reset(this.state.level);
      this.figure.update(this.ai, 0);
      this.vitals.reset();
      this.vitals.pulse = 1;
      this.audio.muffle(this.state.impaired);
      this.audio.beat(true);
      this.trace.classList.remove('flat');
      this.rate.textContent = '72';
      this.report.textContent = 'Cardiac function restored';
      this.ecg.update(0.03, true, true);
      this.trace.style.setProperty('--period', '.83s');
    }
    const rise = Math.min(1, (t - 4.1) / 1.25);
    this.ecg.update(dt, false, true);
    if (rise > 0.53) this.report.textContent = losses[this.state.deaths - 1];
    this.player.camera.position.y = this.player.reducedMotion
      ? 1.67
      : 1.03 + 0.64 * Math.sin((rise * Math.PI) / 2);
    this.player.camera.rotation.x = this.player.reducedMotion
      ? 0
      : 0.56 * (1 - rise);
    this.player.camera.rotation.y = this.player.reducedMotion
      ? 0
      : -0.83 * (1 - rise) * (1 - rise);
    this.bedside.style.opacity = String(1 - rise);
    if (rise < 1) return 'waiting';
    this.bedside.hidden = true;
    this.step = 0;
    this.state.mode = 'playing';
    this.audio.ward?.active(true);
    this.audio.powerHum(this.state.powered || this.state.generator);
    return 'awake';
  }
}
